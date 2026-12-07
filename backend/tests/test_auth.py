from app.core.database import get_db
from app.core.security import get_current_owner, hash_password
from app.models.owner import Owner


def test_login_and_me(client, db):
    owner = Owner(username="shopowner", password_hash=hash_password("secret123"))
    db.add(owner)
    db.commit()

    response = client.post("/api/v1/auth/login", json={"username": "shopowner", "password": "secret123"})
    assert response.status_code == 200
    token = response.json()["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "shopowner"


def test_login_rejects_bad_password(client, db):
    db.add(Owner(username="shopowner", password_hash=hash_password("secret123")))
    db.commit()
    response = client.post("/api/v1/auth/login", json={"username": "shopowner", "password": "wrongpass"})
    assert response.status_code == 401
