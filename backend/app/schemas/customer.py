from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.core.phone import normalize_phone


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    mobile: str = Field(min_length=4, max_length=32)
    consent: bool
    confirm_duplicate: bool = False

    @field_validator("name")
    @classmethod
    def sanitize_name(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("Name is required")
        return value

    @field_validator("mobile")
    @classmethod
    def normalize_mobile(cls, value: str) -> str:
        return normalize_phone(value)

    @field_validator("consent")
    @classmethod
    def require_consent(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Customer consent is required")
        return value


class StatusUpdate(BaseModel):
    status: str


class CustomerResponse(BaseModel):
    id: int
    name: str
    phone_e164: str
    masked_phone: str
    consent: bool
    status: str
    provider_message_id: str | None = None
    error_reason: str | None = None
    created_at: datetime
    updated_at: datetime
    wa_link: str | None = None

    model_config = {"from_attributes": True}


class CustomerListResponse(BaseModel):
    items: list[CustomerResponse]
    limit: int
    offset: int


class DuplicateResponse(BaseModel):
    code: str = "DUPLICATE_CUSTOMER"
    message: str
    existing_customer_id: int
