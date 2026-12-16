from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
import re
import subprocess
import tempfile


def _run(command: list[str], timeout: int = 45) -> str:
    result = subprocess.run(command, capture_output=True, text=True, timeout=timeout, check=False)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or "OCR command failed")
    return result.stdout


def read_bill_text(data: bytes, mime_type: str, filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    if mime_type == "application/pdf" or suffix == ".pdf":
        with tempfile.TemporaryDirectory(prefix="bill-ocr-") as directory:
            pdf_path = Path(directory) / "bill.pdf"
            pdf_path.write_bytes(data)
            text = _run(["pdftotext", "-f", "1", "-l", "3", "-layout", str(pdf_path), "-"])
            if len(text.strip()) >= 40:
                return text[:30_000]

            prefix = Path(directory) / "page"
            _run(["pdftoppm", "-f", "1", "-l", "3", "-r", "160", "-png", str(pdf_path), str(prefix)])
            pages = sorted(Path(directory).glob("page-*.png"))
            chunks = [_run(["tesseract", str(page), "stdout", "--psm", "6"], timeout=60) for page in pages]
            return "\n".join(chunks)[:30_000]

    image_suffix = suffix if suffix in {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".bmp"} else ".img"
    with tempfile.TemporaryDirectory(prefix="bill-ocr-") as directory:
        image_path = Path(directory) / f"bill{image_suffix}"
        image_path.write_bytes(data)
        return _run(["tesseract", str(image_path), "stdout", "--psm", "6"], timeout=60)[:30_000]


def _date_after_label(text: str, label: str) -> date | None:
    match = re.search(rf"{label}\s*(?:date)?\s*[:#-]?\s*(\d{{1,4}}[./-]\d{{1,2}}[./-]\d{{2,4}})", text, re.IGNORECASE)
    if not match:
        return None
    value = match.group(1)
    for pattern in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y-%m-%d", "%d/%m/%y", "%d-%m-%y"):
        try:
            return datetime.strptime(value, pattern).date()
        except ValueError:
            continue
    return None


def _amount_after_label(text: str, label: str) -> Decimal | None:
    match = re.search(
        rf"{label}[^\d\n₹Rs.]*?(?:₹|Rs\.?|INR)?\s*([\d][\d,]*(?:\.\d{{1,2}})?)",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    try:
        return Decimal(match.group(1).replace(",", ""))
    except InvalidOperation:
        return None


def extract_electricity_fields(text: str) -> dict[str, object]:
    lower = text.lower()
    electricity_terms = ("electricity", "electric", "power bill", "energy charge", "kwh", "kilowatt", "meter reading", "units consumed")
    is_electricity = sum(term in lower for term in electricity_terms) >= 1

    consumer_match = re.search(
        r"(?:consumer\s*(?:no\.?|number|id)|account\s*(?:no\.?|number)|customer\s*id|service\s*connection\s*(?:no\.?|number))\s*[:#-]?\s*([A-Z0-9/-]{4,})",
        text,
        re.IGNORECASE,
    )
    units_match = re.search(
        r"(?:units?\s*consumed|consumption|energy\s*consumed|kwh)\s*[:#-]?\s*([\d,]+(?:\.\d{1,2})?)",
        text,
        re.IGNORECASE,
    )
    amount = None
    for label in (r"total\s*amount\s*due", r"net\s*amount\s*payable", r"amount\s*payable", r"bill\s*amount", r"total\s*due"):
        amount = _amount_after_label(text, label)
        if amount is not None:
            break

    provider_match = re.search(r"^([^\n]{2,80}(?:electricity|power|energy|utility)[^\n]{0,80})$", text, re.IGNORECASE | re.MULTILINE)
    parsed = {
        "is_electricity_bill": is_electricity,
        "provider": provider_match.group(1).strip() if provider_match else None,
        "consumer_number": consumer_match.group(1).strip() if consumer_match else None,
        "bill_date": _date_after_label(text, r"(?:bill|billing|issue|invoice)"),
        "due_date": _date_after_label(text, r"(?:due|payment\s+due)"),
        "units_consumed": float(units_match.group(1).replace(",", "")) if units_match else None,
        "amount_due": amount,
        "raw_text": text[:30_000],
    }
    has_fields = any(parsed[key] is not None for key in ("bill_date", "due_date", "consumer_number", "units_consumed", "amount_due"))
    parsed["status"] = "NOT_ELECTRICITY" if not is_electricity else "EXTRACTED" if has_fields else "NEEDS_REVIEW"
    return parsed
