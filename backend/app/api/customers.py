from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_owner
from app.models.customer import Customer, MessageStatus
from app.models.owner import Owner
from app.schemas.customer import CustomerCreate, CustomerListResponse, CustomerResponse, StatusUpdate
from app.services.customer_service import find_duplicate, mask_phone, trigger_message

router = APIRouter(prefix="/customers", tags=["customers"])


def to_response(customer: Customer, wa_link: str | None = None) -> CustomerResponse:
    return CustomerResponse(
        id=customer.id,
        name=customer.name,
        phone_e164=customer.phone_e164,
        masked_phone=mask_phone(customer.phone_e164),
        consent=customer.consent,
        status=customer.status.value,
        provider_message_id=customer.provider_message_id,
        error_reason=customer.error_reason,
        created_at=customer.created_at,
        updated_at=customer.updated_at,
        wa_link=wa_link,
    )


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    duplicate = find_duplicate(db, owner.id, payload.mobile)
    if duplicate and not payload.confirm_duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DUPLICATE_CUSTOMER", "message": "This phone was added in the last 24 hours", "existing_customer_id": duplicate.id},
        )

    customer = Customer(owner_id=owner.id, name=payload.name, phone_e164=payload.mobile, consent=False)
    db.add(customer)
    db.commit()
    db.refresh(customer)
    wa_link = trigger_message(db, customer)
    return to_response(customer, wa_link)


@router.get("", response_model=CustomerListResponse)
def list_customers(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    query = db.query(Customer).filter(Customer.owner_id == owner.id).order_by(desc(Customer.created_at), desc(Customer.id))
    items = query.offset(offset).limit(limit).all()
    return CustomerListResponse(items=[to_response(item) for item in items], limit=limit, offset=offset)


@router.delete("/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_customer_history(
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    db.query(Customer).filter(Customer.owner_id == owner.id).delete(synchronize_session=False)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{customer_id}/resend", response_model=CustomerResponse)
def resend_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    customer = db.get(Customer, customer_id)
    if customer is None or customer.owner_id != owner.id:
        raise HTTPException(status_code=404, detail="Customer not found")
    customer.status = MessageStatus.PENDING
    db.commit()
    db.refresh(customer)
    wa_link = trigger_message(db, customer)
    return to_response(customer, wa_link)


@router.patch("/{customer_id}/status", response_model=CustomerResponse)
def update_status(
    customer_id: int,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    customer = db.get(Customer, customer_id)
    if customer is None or customer.owner_id != owner.id:
        raise HTTPException(status_code=404, detail="Customer not found")
    try:
        status_value = MessageStatus(payload.status.upper())
    except ValueError:
        raise HTTPException(status_code=422, detail="Status must be PENDING, SENT or FAILED")
    if status_value not in (MessageStatus.SENT, MessageStatus.FAILED):
        raise HTTPException(status_code=422, detail="Only SENT or FAILED can be confirmed")
    customer.status = status_value
    if status_value == MessageStatus.SENT:
        customer.error_reason = None
    db.commit()
    db.refresh(customer)
    return to_response(customer)
