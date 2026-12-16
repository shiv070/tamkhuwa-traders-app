from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, Depends, File as FastAPIFile, Form, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_owner
from app.models.bill import Bill
from app.models.customer import Customer
from app.models.owner import Owner
from app.schemas.bill import BillResponse

router = APIRouter(prefix="/bills", tags=["bills"])
MAX_BILL_SIZE = 10 * 1024 * 1024
ALLOWED_MIME_TYPES = {"application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}


def to_response(bill: Bill) -> BillResponse:
    return BillResponse(
        id=bill.id,
        customer_id=bill.customer_id,
        customer_name=bill.customer.name if bill.customer else None,
        filename=bill.filename,
        mime_type=bill.mime_type,
        size=bill.size,
        created_at=bill.created_at,
    )


@router.get("", response_model=list[BillResponse])
def list_bills(db: Session = Depends(get_db), owner: Owner = Depends(get_current_owner)):
    rows = (
        db.query(
            Bill.id,
            Bill.customer_id,
            Customer.name.label("customer_name"),
            Bill.filename,
            Bill.mime_type,
            Bill.size,
            Bill.created_at,
        )
        .outerjoin(Customer, Bill.customer_id == Customer.id)
        .filter(Bill.owner_id == owner.id)
        .order_by(Bill.created_at.desc(), Bill.id.desc())
        .all()
    )
    return [BillResponse(**row._mapping) for row in rows]


@router.post("", response_model=BillResponse, status_code=201)
async def upload_bill(
    file: UploadFile = FastAPIFile(...),
    customer_id: int | None = Form(default=None),
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    if customer_id is not None:
        customer = db.get(Customer, customer_id)
        if customer is None or customer.owner_id != owner.id:
            raise HTTPException(status_code=404, detail="Customer not found")

    mime_type = (file.content_type or "").lower()
    if mime_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=415, detail="Only PDF and image bills are supported")

    data = await file.read(MAX_BILL_SIZE + 1)
    if not data:
        raise HTTPException(status_code=400, detail="The bill file is empty")
    if len(data) > MAX_BILL_SIZE:
        raise HTTPException(status_code=413, detail="Bills must be 10 MB or smaller")

    filename = Path(file.filename or "bill").name[:255] or "bill"
    bill = Bill(
        owner_id=owner.id,
        customer_id=customer_id,
        filename=filename,
        mime_type=mime_type,
        size=len(data),
        data=data,
    )
    db.add(bill)
    db.commit()
    db.refresh(bill)
    return to_response(bill)


@router.get("/{bill_id}/download")
def download_bill(bill_id: int, db: Session = Depends(get_db), owner: Owner = Depends(get_current_owner)):
    bill = db.get(Bill, bill_id)
    if bill is None or bill.owner_id != owner.id:
        raise HTTPException(status_code=404, detail="Bill not found")
    safe_filename = quote(bill.filename, safe="")
    return Response(
        content=bill.data,
        media_type=bill.mime_type,
        headers={"Content-Disposition": f"inline; filename*=UTF-8''{safe_filename}"},
    )


@router.delete("/{bill_id}", status_code=204)
def delete_bill(bill_id: int, db: Session = Depends(get_db), owner: Owner = Depends(get_current_owner)):
    bill = db.get(Bill, bill_id)
    if bill is None or bill.owner_id != owner.id:
        raise HTTPException(status_code=404, detail="Bill not found")
    db.delete(bill)
    db.commit()
    return Response(status_code=204)
