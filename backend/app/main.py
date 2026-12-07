from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from secrets import token_hex

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from . import models, schemas
from .database import Base, engine, get_db, SessionLocal, settings
from .security import create_access_token, current_user, hash_password, require_roles, verify_password

Base.metadata.create_all(bind=engine)
with SessionLocal() as startup_db:
    for role_name, description in (
        ("admin", "Full system administrator"),
        ("receptionist", "Front desk operations"),
        ("staff", "Hotel operations staff"),
        ("customer", "Hotel customer account"),
    ):
        if not startup_db.get(models.Role, role_name):
            startup_db.add(models.Role(name=role_name, description=description))
    startup_db.commit()
app = FastAPI(title="Hotel Management API", version="1.0.0", description="Hotel operations API with role-based access.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

STAFF_ROLES = ("admin", "receptionist", "staff")
ADMIN_ROLES = ("admin",)
FRONT_DESK_ROLES = ("admin", "receptionist")
ACTIVE_RESERVATIONS = ("Confirmed", "Checked-in")
ROOM_STATUSES = ("Available", "Occupied", "Reserved", "Cleaning", "Maintenance")


@app.get("/api/health")
def health():
    return {"status": "ok"}


def authenticate(email: str, password: str, db: Session):
    user = db.query(models.User).filter(func.lower(models.User.email) == email.lower()).first()
    if not user or not user.is_active or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return {"access_token": create_access_token(user), "user": user}


@app.post("/api/auth/login", response_model=schemas.TokenOut)
def login(data: schemas.LoginRequest, db: Session = Depends(get_db)):
    return authenticate(data.email, data.password, db)


@app.post("/api/auth/register", response_model=schemas.TokenOut, status_code=201)
def register_customer(data: schemas.CustomerRegistration, db: Session = Depends(get_db)):
    email = str(data.email).strip().lower()
    existing_customer = db.query(models.Customer.id).filter(func.lower(models.Customer.email) == email).first()
    existing_user = db.query(models.User.id).filter(func.lower(models.User.email) == email).first()
    if existing_customer or existing_user:
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    customer = models.Customer(full_name=data.full_name, email=email, phone=data.phone)
    user = models.User(
        name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
        role="customer",
    )
    db.add_all((customer, user))
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    return {"access_token": create_access_token(user), "user": user}


@app.post("/api/auth/token")
def login_form(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    return authenticate(form.username, form.password, db)


@app.get("/api/auth/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(current_user)):
    return user


@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db), user: models.User = Depends(require_roles(*STAFF_ROLES))):
    if user.role == "staff":
        tasks = db.query(models.HousekeepingTask).filter(models.HousekeepingTask.assigned_to == user.id).count()
        issues = db.query(models.MaintenanceRequest).filter(models.MaintenanceRequest.reported_by == user.id, models.MaintenanceRequest.status != "Resolved").count()
        return {"assigned_tasks": tasks, "open_maintenance": issues}
    rooms = db.query(models.Room).all()
    today = date.today()
    revenue = db.query(func.coalesce(func.sum(models.Payment.amount), 0)).scalar()
    booking_rows = (
        db.query(models.Reservation)
        .options(joinedload(models.Reservation.customer), joinedload(models.Reservation.room))
        .order_by(models.Reservation.created_at.desc()).limit(6).all()
    )
    return {
        "total_rooms": len(rooms),
        "available_rooms": sum(r.status == "Available" for r in rooms),
        "occupied_rooms": sum(r.status == "Occupied" for r in rooms),
        "reserved_rooms": sum(r.status == "Reserved" for r in rooms),
        "maintenance_rooms": sum(r.status == "Maintenance" for r in rooms),
        "customers": db.query(models.Customer).count(),
        "reservations": db.query(models.Reservation).count(),
        "today_check_ins": db.query(models.Reservation).filter(models.Reservation.check_in == today).count(),
        "today_check_outs": db.query(models.Reservation).filter(models.Reservation.check_out == today).count(),
        "revenue": str(revenue),
        "recent_bookings": [
            {"id": r.id, "booking_code": r.booking_code, "customer": r.customer.full_name,
             "room": r.room.number, "status": r.status, "check_in": r.check_in.isoformat(),
             "check_out": r.check_out.isoformat(), "total_amount": str(r.total_amount)}
            for r in booking_rows
        ],
    }


@app.get("/api/categories", response_model=list[schemas.CategoryOut])
def list_categories(db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    return db.query(models.RoomCategory).order_by(models.RoomCategory.name).all()


@app.post("/api/categories", response_model=schemas.CategoryOut, status_code=201)
def create_category(data: schemas.CategoryIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    return create_record(db, models.RoomCategory(**data.model_dump()), "Category name already exists")


@app.put("/api/categories/{category_id}", response_model=schemas.CategoryOut)
def update_category(category_id: int, data: schemas.CategoryIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    record = get_or_404(db, models.RoomCategory, category_id, "Category not found")
    apply_update(record, data.model_dump())
    return commit_record(db, record, "Category name already exists")


@app.delete("/api/categories/{category_id}", status_code=204)
def delete_category(category_id: int, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    category = get_or_404(db, models.RoomCategory, category_id, "Category not found")
    if db.query(models.Room).filter(models.Room.category_id == category_id).first():
        raise HTTPException(409, "Remove or reassign this category's rooms before deleting it")
    db.delete(category)
    db.commit()


@app.get("/api/rooms", response_model=list[schemas.RoomOut])
def list_rooms(
    search: str | None = None, category_id: int | None = None, room_status: str | None = Query(None, alias="status"),
    db: Session = Depends(get_db), user: models.User = Depends(require_roles(*STAFF_ROLES)),
):
    query = db.query(models.Room).options(joinedload(models.Room.category))
    if search:
        query = query.filter(models.Room.number.ilike(f"%{search}%"))
    if category_id:
        query = query.filter(models.Room.category_id == category_id)
    if room_status:
        query = query.filter(models.Room.status == room_status)
    if user.role == "staff":
        assigned_room_ids = db.query(models.HousekeepingTask.room_id).filter(
            models.HousekeepingTask.assigned_to == user.id,
        ).distinct()
        query = query.filter(models.Room.id.in_(assigned_room_ids))
    return query.order_by(models.Room.number).all()


@app.post("/api/rooms", response_model=schemas.RoomOut, status_code=201)
def create_room(data: schemas.RoomIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    if data.status not in ROOM_STATUSES:
        raise HTTPException(422, "Invalid room status")
    if not db.get(models.RoomCategory, data.category_id):
        raise HTTPException(404, "Room category not found")
    return create_record(db, models.Room(**data.model_dump()), "Room number already exists")


@app.put("/api/rooms/{room_id}", response_model=schemas.RoomOut)
def update_room(room_id: int, data: schemas.RoomIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    room = get_or_404(db, models.Room, room_id, "Room not found")
    if data.status not in ROOM_STATUSES:
        raise HTTPException(422, "Invalid room status")
    if not db.get(models.RoomCategory, data.category_id):
        raise HTTPException(404, "Room category not found")
    apply_update(room, data.model_dump())
    return commit_record(db, room, "Room number already exists")


@app.delete("/api/rooms/{room_id}", status_code=204)
def delete_room(room_id: int, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    room = get_or_404(db, models.Room, room_id, "Room not found")
    if db.query(models.Reservation).filter(models.Reservation.room_id == room_id).filter(models.Reservation.status.in_(ACTIVE_RESERVATIONS)).first():
        raise HTTPException(409, "Room has active reservations and cannot be deleted")
    db.delete(room)
    db.commit()


@app.get("/api/customers", response_model=list[schemas.CustomerOut])
def list_customers(search: str | None = None, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    query = db.query(models.Customer)
    if search:
        pattern = f"%{search}%"
        query = query.filter(or_(models.Customer.full_name.ilike(pattern), models.Customer.email.ilike(pattern), models.Customer.phone.ilike(pattern)))
    return query.order_by(models.Customer.full_name).limit(250).all()


@app.post("/api/customers", response_model=schemas.CustomerOut, status_code=201)
def create_customer(data: schemas.CustomerIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    customer = models.Customer(**data.model_dump())
    return create_record(db, customer, "Unable to create customer")


@app.put("/api/customers/{customer_id}", response_model=schemas.CustomerOut)
def update_customer(customer_id: int, data: schemas.CustomerIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    customer = get_or_404(db, models.Customer, customer_id, "Customer not found")
    apply_update(customer, data.model_dump(exclude_unset=True))
    return commit_record(db, customer, "Unable to update customer")


@app.delete("/api/customers/{customer_id}", status_code=204)
def delete_customer(customer_id: int, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    customer = get_or_404(db, models.Customer, customer_id, "Customer not found")
    if db.query(models.Reservation).filter(models.Reservation.customer_id == customer_id).first():
        raise HTTPException(409, "Customer has booking history and cannot be deleted")
    db.delete(customer)
    db.commit()


def reservation_availability(db: Session, room_id: int, check_in: date, check_out: date, exclude_id: int | None = None):
    room = db.query(models.Room).filter(models.Room.id == room_id).with_for_update().first()
    if not room:
        raise HTTPException(404, "Room not found")
    if room.status in ("Maintenance", "Cleaning"):
        raise HTTPException(409, f"Room is {room.status.lower()} and cannot be booked")
    query = db.query(models.Reservation).filter(
        models.Reservation.room_id == room_id,
        models.Reservation.status.in_(ACTIVE_RESERVATIONS),
        models.Reservation.check_in < check_out,
        models.Reservation.check_out > check_in,
    )
    if exclude_id is not None:
        query = query.filter(models.Reservation.id != exclude_id)
    if query.first():
        raise HTTPException(409, "Room is already reserved for overlapping dates")
    return room


@app.get("/api/availability", response_model=list[schemas.RoomOut])
def available_rooms(check_in: date, check_out: date, category_id: int | None = None, guests: int = 1,
                    db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    if check_out <= check_in or guests < 1:
        raise HTTPException(422, "Valid check-in, check-out and guest count are required")
    query = db.query(models.Room).join(models.RoomCategory).options(joinedload(models.Room.category))
    query = query.filter(models.Room.status.notin_(("Maintenance", "Cleaning")), models.RoomCategory.capacity >= guests)
    if category_id:
        query = query.filter(models.Room.category_id == category_id)
    candidates = query.all()
    room_ids = [r.id for r in db.query(models.Reservation.room_id).filter(
        models.Reservation.status.in_(ACTIVE_RESERVATIONS),
        models.Reservation.check_in < check_out, models.Reservation.check_out > check_in,
    ).distinct().all()]
    return [room for room in candidates if room.id not in room_ids]


@app.get("/api/reservations", response_model=list[schemas.ReservationOut])
def list_reservations(search: str | None = None, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    query = db.query(models.Reservation).options(joinedload(models.Reservation.customer), joinedload(models.Reservation.room).joinedload(models.Room.category))
    if search:
        pattern = f"%{search}%"
        query = query.join(models.Customer).filter(or_(models.Reservation.booking_code.ilike(pattern), models.Customer.full_name.ilike(pattern)))
    return query.order_by(models.Reservation.created_at.desc()).limit(300).all()


@app.post("/api/reservations", response_model=schemas.ReservationOut, status_code=201)
def create_reservation(data: schemas.ReservationIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    customer = get_or_404(db, models.Customer, data.customer_id, "Customer not found")
    room = reservation_availability(db, data.room_id, data.check_in, data.check_out)
    if data.guests > room.category.capacity:
        raise HTTPException(422, "Guest count exceeds room capacity")
    if data.status not in ("Pending", "Confirmed"):
        raise HTTPException(422, "New reservations must be Pending or Confirmed")
    nights = (data.check_out - data.check_in).days
    reservation = models.Reservation(
        booking_code=f"HTL-{token_hex(4).upper()}", customer_id=customer.id, room_id=room.id,
        check_in=data.check_in, check_out=data.check_out, guests=data.guests,
        total_amount=room.category.base_price * nights, status=data.status,
    )
    try:
        db.add(reservation)
        db.commit()
        return db.query(models.Reservation).options(joinedload(models.Reservation.customer), joinedload(models.Reservation.room).joinedload(models.Room.category)).filter(models.Reservation.id == reservation.id).one()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Could not create reservation; please retry")


@app.put("/api/reservations/{reservation_id}", response_model=schemas.ReservationOut)
def update_reservation(reservation_id: int, data: schemas.ReservationIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    reservation = get_or_404(db, models.Reservation, reservation_id, "Reservation not found")
    if reservation.status not in ("Pending", "Confirmed"):
        raise HTTPException(409, "Only pending or confirmed reservations can be updated")
    get_or_404(db, models.Customer, data.customer_id, "Customer not found")
    room = reservation_availability(db, data.room_id, data.check_in, data.check_out, reservation_id)
    if data.guests > room.category.capacity:
        raise HTTPException(422, "Guest count exceeds room capacity")
    reservation.customer_id, reservation.room_id = data.customer_id, data.room_id
    reservation.check_in, reservation.check_out, reservation.guests = data.check_in, data.check_out, data.guests
    reservation.status = data.status
    reservation.total_amount = room.category.base_price * (data.check_out - data.check_in).days
    db.commit()
    return db.query(models.Reservation).options(joinedload(models.Reservation.customer), joinedload(models.Reservation.room).joinedload(models.Room.category)).filter(models.Reservation.id == reservation_id).one()


@app.post("/api/reservations/{reservation_id}/cancel")
def cancel_reservation(reservation_id: int, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    reservation = get_or_404(db, models.Reservation, reservation_id, "Reservation not found")
    if reservation.status not in ("Pending", "Confirmed"):
        raise HTTPException(409, "Only pending or confirmed reservations can be cancelled")
    reservation.status = "Cancelled"
    db.commit()
    return {"status": reservation.status}


@app.get("/api/customers/{customer_id}/history")
def customer_history(customer_id: int, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    customer = get_or_404(db, models.Customer, customer_id, "Customer not found")
    reservations = db.query(models.Reservation).options(joinedload(models.Reservation.room)).filter(
        models.Reservation.customer_id == customer_id
    ).order_by(models.Reservation.check_in.desc()).all()
    return {
        "customer_id": customer.id,
        "customer_name": customer.full_name,
        "reservations": [
            {"booking_code": item.booking_code, "room_number": item.room.number, "check_in": item.check_in,
             "check_out": item.check_out, "status": item.status, "total_amount": str(item.total_amount)}
            for item in reservations
        ],
    }


@app.get("/api/services", response_model=list[schemas.ServiceOut])
def list_services(db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    return db.query(models.AdditionalService).order_by(models.AdditionalService.name).all()


@app.post("/api/services", response_model=schemas.ServiceOut, status_code=201)
def create_service(data: schemas.ServiceIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    return create_record(db, models.AdditionalService(**data.model_dump()), "Service name already exists")


@app.post("/api/reservations/{reservation_id}/services", status_code=201)
def add_booking_service(reservation_id: int, data: schemas.BookingServiceIn, db: Session = Depends(get_db),
                        _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    reservation = get_or_404(db, models.Reservation, reservation_id, "Reservation not found")
    if reservation.status in ("Cancelled", "Checked-out"):
        raise HTTPException(409, "Services can only be added to active reservations")
    service = get_or_404(db, models.AdditionalService, data.service_id, "Service not found")
    booking_service = models.BookingService(
        reservation_id=reservation.id, service_id=service.id, quantity=data.quantity, unit_price=service.unit_price,
    )
    return create_record(db, booking_service, "Unable to add service to reservation")


@app.post("/api/reservations/{reservation_id}/check-in")
def check_in(reservation_id: int, db: Session = Depends(get_db), user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    reservation = get_or_404(db, models.Reservation, reservation_id, "Reservation not found")
    if reservation.status != "Confirmed":
        raise HTTPException(409, "Only confirmed reservations can be checked in")
    if reservation.check_in > date.today():
        raise HTTPException(409, "This reservation is not scheduled to check in yet")
    try:
        reservation.status = "Checked-in"
        reservation.room.status = "Occupied"
        db.add(models.CheckIn(reservation_id=reservation.id, handled_by=user.id))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Reservation was already checked in")
    return {"status": reservation.status}


@app.post("/api/reservations/{reservation_id}/check-out")
def check_out(reservation_id: int, extra_charges: Decimal = Decimal("0.00"), db: Session = Depends(get_db), user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    reservation = get_or_404(db, models.Reservation, reservation_id, "Reservation not found")
    if reservation.status != "Checked-in":
        raise HTTPException(409, "Only checked-in reservations can be checked out")
    if extra_charges < 0:
        raise HTTPException(422, "Additional charges cannot be negative")
    services_total = db.query(func.coalesce(func.sum(models.BookingService.quantity * models.BookingService.unit_price), 0)).filter(
        models.BookingService.reservation_id == reservation.id
    ).scalar()
    subtotal = reservation.total_amount + Decimal(services_total) + extra_charges
    tax_amount = (subtotal * settings.tax_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    total = subtotal + tax_amount
    paid = db.query(func.coalesce(func.sum(models.Payment.amount), 0)).filter(models.Payment.reservation_id == reservation.id).scalar()
    try:
        reservation.status = "Checked-out"
        reservation.room.status = "Cleaning"
        db.add(models.CheckOut(reservation_id=reservation.id, handled_by=user.id, extra_charges=extra_charges))
        db.add(models.HousekeepingTask(room_id=reservation.room_id, status="Pending", notes="Post-checkout cleaning"))
        db.add(models.Invoice(reservation_id=reservation.id, invoice_number=f"INV-{token_hex(4).upper()}", tax_amount=tax_amount, total_amount=total))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Reservation was already checked out")
    return {
        "status": reservation.status, "room_charges": str(reservation.total_amount),
        "service_charges": str(services_total), "additional_charges": str(extra_charges),
        "tax": str(tax_amount), "final_amount": str(total), "amount_paid": str(paid),
        "balance": str(max(Decimal("0.00"), total - Decimal(paid))),
    }


@app.get("/api/reservations/{reservation_id}/invoice")
def get_invoice(reservation_id: int, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    reservation = db.query(models.Reservation).options(
        joinedload(models.Reservation.customer), joinedload(models.Reservation.room).joinedload(models.Room.category),
    ).filter(models.Reservation.id == reservation_id).first()
    if reservation is None:
        raise HTTPException(404, "Reservation not found")
    invoice = db.query(models.Invoice).filter(models.Invoice.reservation_id == reservation.id).first()
    if invoice is None:
        raise HTTPException(409, "Invoice is available after check-out")
    checkout = db.query(models.CheckOut).filter(models.CheckOut.reservation_id == reservation.id).first()
    service_rows = db.query(models.BookingService, models.AdditionalService).join(
        models.AdditionalService, models.BookingService.service_id == models.AdditionalService.id,
    ).filter(models.BookingService.reservation_id == reservation.id).all()
    payments = db.query(models.Payment).filter(models.Payment.reservation_id == reservation.id).order_by(models.Payment.recorded_at).all()
    return {
        "invoice_number": invoice.invoice_number, "issued_at": invoice.issued_at,
        "customer": reservation.customer.full_name, "email": reservation.customer.email,
        "booking_code": reservation.booking_code, "room_number": reservation.room.number,
        "room_category": reservation.room.category.name, "check_in": reservation.check_in,
        "check_out": reservation.check_out, "room_charges": str(reservation.total_amount),
        "services": [
            {"name": service.name, "quantity": booking_service.quantity, "unit_price": str(booking_service.unit_price),
             "amount": str(booking_service.unit_price * booking_service.quantity)}
            for booking_service, service in service_rows
        ],
        "additional_charges": str(checkout.extra_charges if checkout else Decimal("0.00")),
        "tax": str(invoice.tax_amount), "total": str(invoice.total_amount),
        "payments": [{"amount": str(payment.amount), "method": payment.method, "date": payment.recorded_at} for payment in payments],
        "amount_paid": str(sum((payment.amount for payment in payments), Decimal("0.00"))),
        "balance": str(max(Decimal("0.00"), invoice.total_amount - sum((payment.amount for payment in payments), Decimal("0.00")))),
    }


@app.get("/api/payments", response_model=list[schemas.PaymentOut])
def list_payments(db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    return db.query(models.Payment).order_by(models.Payment.recorded_at.desc()).limit(500).all()


@app.post("/api/payments", response_model=schemas.PaymentOut, status_code=201)
def create_payment(data: schemas.PaymentIn, db: Session = Depends(get_db), user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    if data.method not in ("Cash", "Card", "UPI"):
        raise HTTPException(422, "Payment method must be Cash, Card, or UPI")
    reservation = get_or_404(db, models.Reservation, data.reservation_id, "Reservation not found")
    if reservation.status == "Cancelled":
        raise HTTPException(409, "Cannot record payment for a cancelled reservation")
    existing = db.query(func.coalesce(func.sum(models.Payment.amount), 0)).filter(models.Payment.reservation_id == reservation.id).scalar()
    service_total = db.query(func.coalesce(func.sum(models.BookingService.quantity * models.BookingService.unit_price), 0)).filter(
        models.BookingService.reservation_id == reservation.id
    ).scalar()
    invoice = db.query(models.Invoice).filter(models.Invoice.reservation_id == reservation.id).first()
    final_amount = invoice.total_amount if invoice else reservation.total_amount + Decimal(service_total)
    if Decimal(existing) + data.amount > final_amount:
        raise HTTPException(422, "Payment exceeds the outstanding reservation balance")
    payment = models.Payment(**data.model_dump(), recorded_by=user.id)
    return create_record(db, payment, "Unable to record payment")


@app.get("/api/housekeeping", response_model=list[schemas.HousekeepingOut])
def list_housekeeping(db: Session = Depends(get_db), user: models.User = Depends(require_roles(*STAFF_ROLES))):
    query = db.query(models.HousekeepingTask)
    if user.role == "staff":
        query = query.filter(models.HousekeepingTask.assigned_to == user.id)
    return query.order_by(models.HousekeepingTask.created_at.desc()).all()


@app.post("/api/housekeeping", response_model=schemas.HousekeepingOut, status_code=201)
def create_housekeeping(data: schemas.HousekeepingIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES, "receptionist"))):
    room = get_or_404(db, models.Room, data.room_id, "Room not found")
    if data.assigned_to and not db.query(models.User).filter(models.User.id == data.assigned_to, models.User.role == "staff", models.User.is_active.is_(True)).first():
        raise HTTPException(422, "Assigned user must be an active staff member")
    room.status = "Cleaning"
    return create_record(db, models.HousekeepingTask(**data.model_dump()), "Unable to create housekeeping task")


@app.get("/api/maintenance", response_model=list[schemas.MaintenanceOut])
def list_maintenance(db: Session = Depends(get_db), user: models.User = Depends(require_roles(*STAFF_ROLES))):
    query = db.query(models.MaintenanceRequest)
    if user.role == "staff":
        query = query.filter(models.MaintenanceRequest.reported_by == user.id)
    return query.order_by(models.MaintenanceRequest.created_at.desc()).limit(300).all()


@app.post("/api/maintenance", response_model=schemas.MaintenanceOut, status_code=201)
def create_maintenance(data: schemas.MaintenanceIn, db: Session = Depends(get_db), user: models.User = Depends(require_roles(*STAFF_ROLES))):
    room = get_or_404(db, models.Room, data.room_id, "Room not found")
    if user.role == "staff" and not db.query(models.HousekeepingTask).filter(
        models.HousekeepingTask.room_id == room.id, models.HousekeepingTask.assigned_to == user.id,
    ).first():
        raise HTTPException(403, "You can only report issues for rooms assigned to you")
    room.status = "Maintenance"
    return create_record(db, models.MaintenanceRequest(room_id=room.id, reported_by=user.id, description=data.description), "Unable to report maintenance")


@app.patch("/api/maintenance/{request_id}", response_model=schemas.MaintenanceOut)
def update_maintenance(request_id: int, request_status: str, db: Session = Depends(get_db),
                       _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    request = get_or_404(db, models.MaintenanceRequest, request_id, "Maintenance request not found")
    if request_status not in ("Open", "In Progress", "Resolved"):
        raise HTTPException(422, "Invalid maintenance status")
    request.status = request_status
    if request_status == "Resolved" and not db.query(models.MaintenanceRequest).filter(
        models.MaintenanceRequest.room_id == request.room_id, models.MaintenanceRequest.status != "Resolved",
        models.MaintenanceRequest.id != request.id,
    ).first():
        active_booking = db.query(models.Reservation).filter(
            models.Reservation.room_id == request.room_id, models.Reservation.status == "Checked-in",
        ).first()
        pending_cleaning = db.query(models.HousekeepingTask).filter(
            models.HousekeepingTask.room_id == request.room_id, models.HousekeepingTask.status != "Completed",
        ).first()
        request.room.status = "Occupied" if active_booking else "Cleaning" if pending_cleaning else "Available"
    db.commit()
    db.refresh(request)
    return request


@app.patch("/api/housekeeping/{task_id}")
def update_housekeeping(task_id: int, task_status: str, db: Session = Depends(get_db), user: models.User = Depends(require_roles(*STAFF_ROLES))):
    task = get_or_404(db, models.HousekeepingTask, task_id, "Task not found")
    if task_status not in ("Assigned", "In Progress", "Completed"):
        raise HTTPException(422, "Invalid housekeeping status")
    if user.role == "staff" and task.assigned_to != user.id:
        raise HTTPException(403, "This task is assigned to another staff member")
    task.status = task_status
    if task_status == "Completed":
        task.completed_at = datetime.utcnow()
        open_maintenance = db.query(models.MaintenanceRequest).filter(
            models.MaintenanceRequest.room_id == task.room_id, models.MaintenanceRequest.status != "Resolved",
        ).first()
        active_booking = db.query(models.Reservation).filter(
            models.Reservation.room_id == task.room_id, models.Reservation.status == "Checked-in",
        ).first()
        task.room.status = "Maintenance" if open_maintenance else "Occupied" if active_booking else "Available"
    db.commit()
    return {"id": task.id, "status": task.status, "room_status": task.room.status}


@app.get("/api/staff", response_model=list[schemas.UserOut])
def list_staff(db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    return db.query(models.User).filter(models.User.role.in_(("staff", "receptionist"))).order_by(models.User.name).all()


@app.get("/api/staff/housekeepers", response_model=list[schemas.UserOut])
def list_housekeepers(db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    return db.query(models.User).filter(
        models.User.role == "staff", models.User.is_active.is_(True),
    ).order_by(models.User.name).all()


@app.post("/api/staff", response_model=schemas.UserOut, status_code=201)
def create_staff(data: schemas.StaffIn, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    if data.role not in ("staff", "receptionist"):
        raise HTTPException(422, "Staff role must be staff or receptionist")
    user = models.User(name=data.name, email=data.email.lower(), password_hash=hash_password(data.password), role=data.role)
    db.add(user)
    db.flush()
    db.add(models.Staff(user_id=user.id, phone=data.phone, job_title=data.job_title))
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email is already registered")
    return user


@app.patch("/api/staff/{staff_id}/active", response_model=schemas.UserOut)
def update_staff_status(staff_id: int, active: bool, db: Session = Depends(get_db), _user: models.User = Depends(require_roles(*ADMIN_ROLES))):
    staff_user = get_or_404(db, models.User, staff_id, "Staff account not found")
    if staff_user.role not in ("staff", "receptionist"):
        raise HTTPException(409, "This account is not a staff account")
    staff_user.is_active = active
    db.commit()
    db.refresh(staff_user)
    return staff_user


@app.get("/api/reports/summary")
def report_summary(start: date | None = None, end: date | None = None, db: Session = Depends(get_db),
                   _user: models.User = Depends(require_roles(*FRONT_DESK_ROLES))):
    query = db.query(models.Reservation)
    if start:
        query = query.filter(models.Reservation.check_in >= start)
    if end:
        query = query.filter(models.Reservation.check_in <= end)
    reservations = query.all()
    ids = [r.id for r in reservations]
    revenue = db.query(func.coalesce(func.sum(models.Payment.amount), 0))
    if ids:
        revenue = revenue.filter(models.Payment.reservation_id.in_(ids))
        revenue_value = revenue.scalar()
    else:
        revenue_value = 0
    return {
        "bookings": len(reservations),
        "revenue": str(revenue_value),
        "occupancy": {status: db.query(models.Room).filter(models.Room.status == status).count() for status in ROOM_STATUSES},
        "reservations": [
            {"booking_code": r.booking_code, "customer": r.customer.full_name, "status": r.status,
             "check_in": r.check_in.isoformat(), "check_out": r.check_out.isoformat(), "amount": str(r.total_amount)}
            for r in reservations
        ],
    }


def get_or_404(db: Session, model, item_id: int, message: str):
    record = db.get(model, item_id)
    if record is None:
        raise HTTPException(404, message)
    return record


def create_record(db: Session, record, conflict_message: str):
    db.add(record)
    return commit_record(db, record, conflict_message, status_code=201)


def commit_record(db: Session, record, conflict_message: str, status_code: int = 200):
    try:
        db.commit()
        db.refresh(record)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, conflict_message)
    return record
