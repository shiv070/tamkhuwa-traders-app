from datetime import date, datetime

from pydantic import BaseModel


class BillResponse(BaseModel):
    id: int
    customer_id: int | None
    customer_name: str | None
    filename: str
    mime_type: str
    size: int
    created_at: datetime


class ElectricityBillRecordResponse(BaseModel):
    id: int
    bill_id: int
    bill_filename: str
    customer_name: str | None
    bill_date: date | None
    due_date: date | None
    provider: str | None
    consumer_number: str | None
    units_consumed: float | None
    amount_due: float | None
    is_electricity_bill: bool | None
    status: str
    extracted_at: datetime


class ElectricityBillRecordDetailResponse(ElectricityBillRecordResponse):
    raw_text: str
