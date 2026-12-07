import getpass

from app.database import Base, SessionLocal, engine
from app.models import Role, User
from app.security import hash_password

Base.metadata.create_all(bind=engine)
db = SessionLocal()
try:
    for role_name, description in (
        ("admin", "Full system administrator"),
        ("receptionist", "Front desk operations"),
        ("staff", "Hotel operations staff"),
    ):
        if not db.get(Role, role_name):
            db.add(Role(name=role_name, description=description))
    db.commit()
    if db.query(User).filter(User.role == "admin").first():
        raise SystemExit("An administrator already exists.")
    name = input("Administrator name: ").strip()
    email = input("Administrator email: ").strip().lower()
    password = getpass.getpass("Administrator password (minimum 12 characters): ")
    if len(password) < 12:
        raise SystemExit("Password must contain at least 12 characters.")
    db.add(User(name=name, email=email, password_hash=hash_password(password), role="admin"))
    db.commit()
    print("Administrator created.")
finally:
    db.close()
