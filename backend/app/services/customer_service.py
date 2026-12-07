from datetime import datetime, timedelta, timezone

from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models.customer import Customer, MessageStatus
from app.providers import get_message_provider


MESSAGE_TEMPLATE = "Thank you {name} for shopping at Tamkhuwa Traders! We truly appreciate your purchase. For any help, just reply to this message."


def mask_phone(phone: str) -> str:
    if len(phone) <= 7:
        return "***"
    return f"{phone[:3]}******{phone[-3:]}"


def find_duplicate(db: Session, owner_id: int, phone: str) -> Customer | None:
    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    return db.query(Customer).filter(
        Customer.owner_id == owner_id,
        Customer.phone_e164 == phone,
        Customer.created_at >= cutoff,
    ).order_by(desc(Customer.created_at)).first()


def trigger_message(db: Session, customer: Customer) -> str | None:
    provider = get_message_provider()
    result = provider.send(customer.phone_e164, customer.name)
    customer.status = MessageStatus(result.status)
    customer.provider_message_id = result.message_id
    customer.error_reason = result.error_reason
    db.commit()
    db.refresh(customer)
    return result.wa_link
