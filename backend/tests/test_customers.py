from app.core.security import create_access_token, hash_password
from app.models.owner import Owner


def create_owner(db):
    owner = Owner(username="shopowner", password_hash=hash_password("secret123"))
    db.add(owner)
    db.commit()
    db.refresh(owner)
    return owner


def auth_headers(owner):
    return {"Authorization": f"Bearer {create_access_token(owner.id)}"}


def test_create_customer_returns_wa_link(client, db):
    owner = create_owner(db)
    response = client.post("/api/v1/customers", headers=auth_headers(owner), json={
        "name": "Ravi Kumar",
        "mobile": "9876543210",
        "consent": True,
    })
    assert response.status_code == 201
    body = response.json()
    assert body["phone_e164"] == "+919876543210"
    assert body["status"] == "PENDING"
    assert body["wa_link"].startswith("https://wa.me/919876543210?text=")


def test_duplicate_guard(client, db):
    owner = create_owner(db)
    headers = auth_headers(owner)
    payload = {"name": "Ravi Kumar", "mobile": "9876543210", "consent": True}
    first = client.post("/api/v1/customers", headers=headers, json=payload)
    assert first.status_code == 201

    duplicate = client.post("/api/v1/customers", headers=headers, json=payload)
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "DUPLICATE_CUSTOMER"


def test_list_newest_first(client, db):
    owner = create_owner(db)
    headers = auth_headers(owner)
    for name in ("Asha", "Bharat"):
        response = client.post("/api/v1/customers", headers=headers, json={"name": name, "mobile": "9876543210", "consent": True, "confirm_duplicate": True})
        assert response.status_code == 201

    result = client.get("/api/v1/customers?limit=10&offset=0", headers=headers)
    assert result.status_code == 200
    assert result.json()["items"][0]["name"] == "Bharat"
