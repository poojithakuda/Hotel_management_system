import os
import unittest

os.environ["DATABASE_URL"] = "sqlite:///./hotel_test.db"

from datetime import date, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient

from app import models
from app.database import Base, SessionLocal, engine, get_db, settings
from app.main import app
from app.security import create_access_token, hash_password


class BookingWorkflowTests(unittest.TestCase):
    def setUp(self):
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        db.add_all([
            models.Role(name="admin", description="Administrator"),
            models.Role(name="receptionist", description="Front desk"),
            models.Role(name="staff", description="Hotel staff"),
        ])
        db.commit()
        user = models.User(name="Test Admin", email="admin@example.test", password_hash=hash_password("test-password"), role="admin")
        db.add(user)
        db.flush()
        category = models.RoomCategory(name="Deluxe", base_price=Decimal("100.00"), capacity=2, amenities="Wi-Fi")
        db.add(category)
        db.flush()
        db.add_all([
            models.Room(number="101", category_id=category.id, floor=1),
            models.Customer(full_name="Alex Guest", phone="5550100"),
        ])
        db.commit()
        token = create_access_token(user)
        db.close()

        def override_db():
            session = SessionLocal()
            try:
                yield session
            finally:
                session.close()

        app.dependency_overrides[get_db] = override_db
        self.client = TestClient(app)
        self.client.headers.update({"Authorization": f"Bearer {token}"})

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=engine)
        settings.tax_rate = Decimal("0.00")

    def test_overlapping_confirmed_reservations_are_rejected(self):
        start = date.today() + timedelta(days=10)
        first = self.client.post("/api/reservations", json={
            "customer_id": 1, "room_id": 1, "check_in": start.isoformat(),
            "check_out": (start + timedelta(days=2)).isoformat(), "guests": 2,
        })
        self.assertEqual(first.status_code, 201)

        overlapping = self.client.post("/api/reservations", json={
            "customer_id": 1, "room_id": 1, "check_in": (start + timedelta(days=1)).isoformat(),
            "check_out": (start + timedelta(days=3)).isoformat(), "guests": 1,
        })
        self.assertEqual(overlapping.status_code, 409)

        adjacent = self.client.post("/api/reservations", json={
            "customer_id": 1, "room_id": 1, "check_in": (start + timedelta(days=2)).isoformat(),
            "check_out": (start + timedelta(days=3)).isoformat(), "guests": 1,
        })
        self.assertEqual(adjacent.status_code, 201)

    def test_availability_uses_requested_dates_not_only_current_room_state(self):
        start = date.today() + timedelta(days=4)
        first = self.client.post("/api/reservations", json={
            "customer_id": 1, "room_id": 1, "check_in": start.isoformat(),
            "check_out": (start + timedelta(days=2)).isoformat(), "guests": 1,
        })
        self.assertEqual(first.status_code, 201)
        db = SessionLocal()
        db.get(models.Room, 1).status = "Occupied"
        db.commit()
        db.close()
        available = self.client.get("/api/availability", params={
            "check_in": (start + timedelta(days=2)).isoformat(),
            "check_out": (start + timedelta(days=3)).isoformat(), "guests": 1,
        })
        self.assertEqual(available.status_code, 200)
        self.assertEqual([room["number"] for room in available.json()], ["101"])

    def test_staff_access_is_limited_and_customer_ids_are_not_returned(self):
        created = self.client.post("/api/customers", json={
            "full_name": "Private Guest", "phone": "5550133",
            "id_document_type": "Passport", "id_document_reference": "sensitive-reference",
        })
        self.assertEqual(created.status_code, 201)
        self.assertNotIn("id_document_reference", created.json())

        db = SessionLocal()
        staff_user = models.User(name="Room Attendant", email="staff@example.test", password_hash=hash_password("test-password"), role="staff")
        db.add(staff_user)
        db.flush()
        db.add(models.HousekeepingTask(room_id=1, assigned_to=staff_user.id, status="Assigned"))
        db.commit()
        token = create_access_token(staff_user)
        db.close()
        self.client.headers.update({"Authorization": f"Bearer {token}"})

        self.assertEqual(self.client.get("/api/customers").status_code, 403)
        self.assertEqual(self.client.get("/api/reservations").status_code, 403)
        self.assertEqual([room["number"] for room in self.client.get("/api/rooms").json()], ["101"])
        self.assertNotIn("revenue", self.client.get("/api/dashboard").json())

    def test_checkout_tracks_balance_and_completes_housekeeping(self):
        settings.tax_rate = Decimal("0.10")
        start = date.today()
        created = self.client.post("/api/reservations", json={
            "customer_id": 1, "room_id": 1, "check_in": start.isoformat(),
            "check_out": (start + timedelta(days=1)).isoformat(), "guests": 1,
        })
        self.assertEqual(created.status_code, 201)
        reservation_id = created.json()["id"]

        payment = self.client.post("/api/payments", json={
            "reservation_id": reservation_id, "amount": "40.00", "method": "Cash",
        })
        self.assertEqual(payment.status_code, 201)
        service = self.client.post("/api/services", json={"name": "Airport transfer", "unit_price": "20.00"})
        self.assertEqual(service.status_code, 201)
        added_service = self.client.post(f"/api/reservations/{reservation_id}/services", json={
            "service_id": service.json()["id"], "quantity": 1,
        })
        self.assertEqual(added_service.status_code, 201)
        self.assertEqual(self.client.post(f"/api/reservations/{reservation_id}/check-in").status_code, 200)

        checked_out = self.client.post(f"/api/reservations/{reservation_id}/check-out", params={"extra_charges": "10.00"})
        self.assertEqual(checked_out.status_code, 200)
        self.assertEqual(checked_out.json()["tax"], "13.00")
        self.assertEqual(checked_out.json()["balance"], "103.00")

        remaining = self.client.post("/api/payments", json={
            "reservation_id": reservation_id, "amount": "103.00", "method": "Card",
        })
        self.assertEqual(remaining.status_code, 201)
        invoice = self.client.get(f"/api/reservations/{reservation_id}/invoice")
        self.assertEqual(invoice.status_code, 200)
        self.assertEqual(invoice.json()["total"], "143.00")
        self.assertEqual(invoice.json()["tax"], "13.00")
        self.assertEqual(invoice.json()["services"][0]["name"], "Airport transfer")
        tasks = self.client.get("/api/housekeeping")
        self.assertEqual(tasks.status_code, 200)
        task_id = tasks.json()[0]["id"]
        completed = self.client.patch(f"/api/housekeeping/{task_id}", params={"task_status": "Completed"})
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.json()["room_status"], "Available")


if __name__ == "__main__":
    unittest.main()
