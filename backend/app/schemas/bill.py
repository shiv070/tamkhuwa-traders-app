from datetime import datetime

from pydantic import BaseModel


class BillResponse(BaseModel):
    id: int
    customer_id: int | None
    customer_name: str | None
    filename: str
    mime_type: str
    size: int
    created_at: datetime
