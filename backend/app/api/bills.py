from pathlib import Path
import logging
from urllib.parse import quote

from fastapi import APIRouter, BackgroundTasks, Depends, File as FastAPIFile, Form, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db
from app.core.security import get_current_owner
from app.models.bill import Bill
from app.models.customer import Customer
from app.models.electricity_bill_record import BillLineItem, ElectricityBillRecord
from app.models.owner import Owner
from app.schemas.bill import BillResponse, ElectricityBillRecordDetailResponse, ElectricityBillRecordResponse
from app.services.electricity_ocr import extract_bill_fields, read_bill_text

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/bills", tags=["bills"])
MAX_BILL_SIZE = 10 * 1024 * 1024
ALLOWED_MIME_TYPES = {"application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}


def process_bill_ocr(bill_id: int) -> None:
    db = SessionLocal()
    try:
        bill = db.get(Bill, bill_id)
        record = db.query(ElectricityBillRecord).filter(ElectricityBillRecord.bill_id == bill_id).first()
        if bill is None or record is None:
            return
        try:
            text = read_bill_text(bill.data, bill.mime_type, bill.filename)
            extracted = extract_bill_fields(text)
            items = extracted.pop("items")
            for key, value in extracted.items():
                setattr(record, key, value)
            record.items = [BillLineItem(**item) for item in items]
            db.commit()
        except Exception:
            logger.exception("Electricity bill OCR failed", extra={"bill_id": bill_id})
            record.status = "OCR_FAILED"
            record.raw_text = ""
            record.is_electricity_bill = None
            record.items = []
            db.commit()
    except Exception:
        db.rollback()
        logger.exception("Unable to save electricity bill OCR result", extra={"bill_id": bill_id})
    finally:
        db.close()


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
    background_tasks: BackgroundTasks,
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
    db.flush()
    record = ElectricityBillRecord(owner_id=owner.id, bill_id=bill.id, raw_text="", status="PROCESSING")
    db.add(record)
    db.commit()
    db.refresh(bill)
    background_tasks.add_task(process_bill_ocr, bill.id)
    return to_response(bill)


@router.get("/records", response_model=list[ElectricityBillRecordResponse])
def list_electricity_records(db: Session = Depends(get_db), owner: Owner = Depends(get_current_owner)):
    rows = (
        db.query(
            ElectricityBillRecord.id,
            ElectricityBillRecord.bill_id,
            Bill.filename.label("bill_filename"),
            Customer.name.label("customer_name"),
            ElectricityBillRecord.bill_date,
            ElectricityBillRecord.due_date,
            ElectricityBillRecord.provider,
            ElectricityBillRecord.consumer_number,
            ElectricityBillRecord.units_consumed,
            ElectricityBillRecord.amount_due,
            ElectricityBillRecord.total_amount,
            ElectricityBillRecord.is_electricity_bill,
            ElectricityBillRecord.status,
            ElectricityBillRecord.extracted_at,
        )
        .join(Bill, ElectricityBillRecord.bill_id == Bill.id)
        .outerjoin(Customer, Bill.customer_id == Customer.id)
        .filter(ElectricityBillRecord.owner_id == owner.id)
        .order_by(ElectricityBillRecord.bill_date.desc().nullslast(), ElectricityBillRecord.extracted_at.desc())
        .limit(200)
        .all()
    )
    if not rows:
        return []
    record_ids = [row.id for row in rows]
    line_items = (
        db.query(BillLineItem)
        .filter(BillLineItem.record_id.in_(record_ids))
        .order_by(BillLineItem.id)
        .all()
    )
    items_by_record: dict[int, list[BillLineItem]] = {}
    for item in line_items:
        items_by_record.setdefault(item.record_id, []).append(item)
    return [
        ElectricityBillRecordResponse(**row._mapping, items=items_by_record.get(row.id, []))
        for row in rows
    ]


@router.get("/records/{record_id}", response_model=ElectricityBillRecordDetailResponse)
def get_electricity_record(record_id: int, db: Session = Depends(get_db), owner: Owner = Depends(get_current_owner)):
    row = (
        db.query(
            ElectricityBillRecord.id,
            ElectricityBillRecord.bill_id,
            Bill.filename.label("bill_filename"),
            Customer.name.label("customer_name"),
            ElectricityBillRecord.bill_date,
            ElectricityBillRecord.due_date,
            ElectricityBillRecord.provider,
            ElectricityBillRecord.consumer_number,
            ElectricityBillRecord.units_consumed,
            ElectricityBillRecord.amount_due,
            ElectricityBillRecord.total_amount,
            ElectricityBillRecord.is_electricity_bill,
            ElectricityBillRecord.status,
            ElectricityBillRecord.extracted_at,
            ElectricityBillRecord.raw_text,
        )
        .join(Bill, ElectricityBillRecord.bill_id == Bill.id)
        .outerjoin(Customer, Bill.customer_id == Customer.id)
        .filter(ElectricityBillRecord.id == record_id, ElectricityBillRecord.owner_id == owner.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Electricity bill record not found")
    line_items = db.query(BillLineItem).filter(BillLineItem.record_id == record_id).order_by(BillLineItem.id).all()
    return ElectricityBillRecordDetailResponse(**row._mapping, items=line_items)


@router.post("/{bill_id}/extract", status_code=202)
def retry_bill_extraction(
    bill_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    owner: Owner = Depends(get_current_owner),
):
    bill = db.get(Bill, bill_id)
    if bill is None or bill.owner_id != owner.id:
        raise HTTPException(status_code=404, detail="Bill not found")

    record = db.query(ElectricityBillRecord).filter(ElectricityBillRecord.bill_id == bill.id).first()
    if record is None:
        record = ElectricityBillRecord(owner_id=owner.id, bill_id=bill.id, raw_text="", status="PROCESSING")
        db.add(record)
    else:
        record.status = "PROCESSING"
        record.raw_text = ""
    db.commit()
    background_tasks.add_task(process_bill_ocr, bill.id)
    return {"bill_id": bill.id, "status": "PROCESSING"}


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
