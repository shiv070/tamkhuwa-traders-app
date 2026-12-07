import time

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, get_current_owner, verify_password
from app.models.owner import Owner
from app.schemas.auth import LoginRequest, OwnerResponse, TokenResponse

router = APIRouter(prefix="/auth", tags=["auth"])
login_attempts: dict[str, list[float]] = {}


def rate_limit_login(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    attempts = [timestamp for timestamp in login_attempts.get(ip, []) if now - timestamp < 60]
    if len(attempts) >= 5:
        raise HTTPException(status_code=429, detail="Too many login attempts. Try again in a minute.")
    attempts.append(now)
    login_attempts[ip] = attempts


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    rate_limit_login(request)
    owner = db.query(Owner).filter(Owner.username == payload.username.strip()).first()
    if owner is None or not verify_password(payload.password, owner.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")
    return TokenResponse(access_token=create_access_token(owner.id))


@router.get("/me", response_model=OwnerResponse)
def me(owner: Owner = Depends(get_current_owner)):
    return owner
