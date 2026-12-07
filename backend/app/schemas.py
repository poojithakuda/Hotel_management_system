from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class CustomerRegistration(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=40)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be no more than 72 UTF-8 bytes")
        return value


class UserOut(ORMModel):
    id: int
    name: str
    email: EmailStr
    role: str
    is_active: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CategoryIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    description: str | None = None
    base_price: Decimal = Field(gt=0)
    capacity: int = Field(ge=1, le=20)
    amenities: str = ""


class CategoryOut(ORMModel):
    id: int
    name: str
    description: str | None
    base_price: Decimal
    capacity: int
    amenities: str


class RoomIn(BaseModel):
    number: str = Field(min_length=1, max_length=20)
    category_id: int
    floor: int = Field(ge=0)
    status: str = "Available"
    description: str | None = None


class RoomOut(ORMModel):
    id: int
    number: str
    category_id: int
    floor: int
    status: str
    description: str | None
    category: CategoryOut


class CustomerIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr | None = None
    phone: str = Field(min_length=5, max_length=40)
    address: str | None = None
    id_document_type: str | None = None
    id_document_reference: str | None = None


class CustomerOut(ORMModel):
    id: int
    full_name: str
    email: EmailStr | None
    phone: str
    address: str | None
    created_at: datetime


class ReservationIn(BaseModel):
    customer_id: int
    room_id: int
    check_in: date
    check_out: date
    guests: int = Field(ge=1)
    status: str = "Confirmed"

    @model_validator(mode="after")
    def valid_dates(self):
        if self.check_out <= self.check_in:
            raise ValueError("Check-out must be after check-in")
        return self


class ReservationOut(ORMModel):
    id: int
    booking_code: str
    customer_id: int
    room_id: int
    check_in: date
    check_out: date
    guests: int
    total_amount: Decimal
    status: str
    customer: CustomerOut
    room: RoomOut


class PaymentIn(BaseModel):
    reservation_id: int
    amount: Decimal = Field(gt=0)
    method: str


class PaymentOut(ORMModel):
    id: int
    reservation_id: int
    amount: Decimal
    method: str
    recorded_at: datetime


class HousekeepingIn(BaseModel):
    room_id: int
    assigned_to: int | None = None
    notes: str | None = None


class HousekeepingOut(ORMModel):
    id: int
    room_id: int
    assigned_to: int | None
    status: str
    notes: str | None
    created_at: datetime
    completed_at: datetime | None


class ServiceIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    unit_price: Decimal = Field(gt=0)


class ServiceOut(ORMModel):
    id: int
    name: str
    unit_price: Decimal


class BookingServiceIn(BaseModel):
    service_id: int
    quantity: int = Field(ge=1, le=100)


class MaintenanceIn(BaseModel):
    room_id: int
    description: str = Field(min_length=5, max_length=2000)


class MaintenanceOut(ORMModel):
    id: int
    room_id: int
    reported_by: int
    description: str
    status: str
    created_at: datetime


class StaffIn(BaseModel):
    name: str = Field(min_length=2)
    email: EmailStr
    password: str = Field(min_length=8)
    role: str
    phone: str | None = None
    job_title: str = "Hotel Staff"
