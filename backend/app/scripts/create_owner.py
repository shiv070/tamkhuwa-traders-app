import os

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.owner import Owner
from app.models.customer import Customer


def main() -> None:
    username = os.getenv("OWNER_USERNAME") or input("Owner username: ").strip()
    password = os.getenv("OWNER_PASSWORD") or input("Owner password: ").strip()
    if len(username) < 3 or len(password) < 8:
        raise ValueError("Username must be at least 3 characters and password at least 8 characters")

    db = SessionLocal()
    try:
        existing = db.query(Owner).order_by(Owner.id).first()
        if existing:
            existing.username = username
            existing.password_hash = hash_password(password)
            db.commit()
            print("Owner credentials updated")
            return
        db.add(Owner(username=username, password_hash=hash_password(password)))
        db.commit()
        print("Owner created")
    finally:
        db.close()


if __name__ == "__main__":
    main()
