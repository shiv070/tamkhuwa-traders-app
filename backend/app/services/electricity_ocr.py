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


def _has_readable_text(text: str) -> bool:
    return sum(character.isalnum() for character in text) >= 30


def read_bill_text(data: bytes, mime_type: str, filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    if mime_type == "application/pdf" or suffix == ".pdf":
        with tempfile.TemporaryDirectory(prefix="bill-ocr-") as directory:
            pdf_path = Path(directory) / "bill.pdf"
            pdf_path.write_bytes(data)
            text = _run(["pdftotext", "-f", "1", "-l", "3", "-layout", str(pdf_path), "-"])
            if _has_readable_text(text):
                return text[:30_000]

            prefix = Path(directory) / "page"
            _run(["pdftoppm", "-f", "1", "-l", "3", "-r", "240", "-png", str(pdf_path), str(prefix)])
            pages = sorted(Path(directory).glob("page-*.png"))
            chunks = [_run(["tesseract", str(page), "stdout", "-l", "eng+hin", "--psm", "6"], timeout=60) for page in pages]
            return "\n".join(chunks)[:30_000]

    image_suffix = suffix if suffix in {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".bmp"} else ".img"
    with tempfile.TemporaryDirectory(prefix="bill-ocr-") as directory:
        image_path = Path(directory) / f"bill{image_suffix}"
        image_path.write_bytes(data)
        return _run(["tesseract", str(image_path), "stdout", "-l", "eng+hin", "--psm", "6"], timeout=60)[:30_000]


def _date_after_label(text: str, label: str) -> date | None:
    normalized = text.translate(str.maketrans("०१२३४५६७८९", "0123456789"))
    match = re.search(rf"{label}\s*(?:date|तिथि|दिनांक)?\s*[:#-]?\s*(\d{{1,4}}[./-]\d{{1,2}}[./-]\d{{2,4}})", normalized, re.IGNORECASE)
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
    normalized = text.translate(str.maketrans("०१२३४५६७८९", "0123456789"))
    match = re.search(
        rf"{label}[^\d\n₹Rs.]*?(?:₹|Rs\.?|INR)?\s*([\d][\d,]*(?:\.\d{{1,2}})?)",
        normalized,
        re.IGNORECASE,
    )
    if not match:
        return None
    try:
        return Decimal(match.group(1).replace(",", ""))
    except InvalidOperation:
        return None


def _extract_line_items(text: str) -> list[dict[str, object]]:
    normalized = text.translate(str.maketrans("०१२३४५६७८९", "0123456789"))
    items: list[dict[str, object]] = []
    numeric = re.compile(r"(?<![A-Za-z])(?:₹|Rs\.?\s*)?(\d[\d,]*(?:\.\d{1,2})?)")
    skip_labels = ("subtotal", "sub total", "grand total", "net total", "amount due", "total payable", "total amount", "taxable amount", "cgst", "sgst", "igst", "discount", "balance", "देय राशि", "कुल योग", "कुल राशि")

    for raw_line in normalized.splitlines():
        line = " ".join(raw_line.split()).strip(" |\t")
        lower = line.lower()
        if len(line) < 4 or any(label in lower for label in skip_labels):
            continue
        if "description" in lower and ("qty" in lower or "amount" in lower):
            continue

        matches = list(numeric.finditer(line))
        if not matches:
            continue

        # Item rows normally end with amount, or quantity/rate/amount. Keeping
        # the trailing columns makes this work with the layout from pdftotext
        # as well as Tesseract's plain OCR output.
        trailing = matches[-3:]
        first_value = trailing[0]
        description = line[:first_value.start()].strip(" .|:-#")
        description = re.sub(r"^\d{1,3}[.)-]?\s*", "", description).strip()
        if len(re.sub(r"\W", "", description)) < 2:
            continue

        quantity = None
        unit = None
        unit_price = None
        if len(trailing) >= 3:
            try:
                quantity = float(trailing[-3].group(1).replace(",", ""))
                unit_price = Decimal(trailing[-2].group(1).replace(",", ""))
                unit = line[trailing[-3].end():trailing[-2].start()].strip(" .|:-")[:40] or None
            except (ValueError, InvalidOperation):
                continue
            total_match = trailing[-1]
        elif len(trailing) == 2:
            try:
                unit_price = Decimal(trailing[-2].group(1).replace(",", ""))
            except InvalidOperation:
                continue
            total_match = trailing[-1]
        else:
            total_match = trailing[-1]

        try:
            line_total = Decimal(total_match.group(1).replace(",", ""))
        except InvalidOperation:
            continue

        items.append({
            "description": description[:300],
            "quantity": quantity,
            "unit": unit,
            "unit_price": unit_price,
            "line_total": line_total,
        })
        if len(items) >= 100:
            break

    return items


def extract_bill_fields(text: str) -> dict[str, object]:
    lower = text.lower()
    normalized = text.translate(str.maketrans("०१२३४५६७८९", "0123456789"))
    electricity_terms = ("electricity", "electric", "power bill", "energy charge", "kwh", "kilowatt", "meter reading", "units consumed", "बिजली", "विद्युत", "ऊर्जा", "यूनिट")
    is_electricity = sum(term in lower for term in electricity_terms) >= 1

    consumer_match = re.search(
        r"(?:consumer\s*(?:no\.?|number|id)|account\s*(?:no\.?|number)|customer\s*id|service\s*connection\s*(?:no\.?|number)|उपभोक्ता\s*(?:क्रमांक|संख्या|नंबर|आईडी)|खाता\s*(?:संख्या|नंबर)|कनेक्शन\s*(?:संख्या|नंबर))\s*[:#-]?\s*([A-Z0-9/-]{4,})",
        normalized,
        re.IGNORECASE,
    )
    units_match = re.search(
        r"(?:units?\s*consumed|consumption|energy\s*consumed|kwh|यूनिट\s*(?:खपत|उपभोग)?|खपत)\s*[:#-]?\s*([\d,]+(?:\.\d{1,2})?)",
        normalized,
        re.IGNORECASE,
    )
    amount = None
    for label in (r"grand\s*total", r"net\s*amount\s*payable", r"total\s*amount\s*due", r"total\s*payable", r"amount\s*payable", r"bill\s*amount", r"total\s*due", r"कुल\s*देय", r"देय\s*राशि", r"कुल\s*राशि", r"कुल\s*योग"):
        amount = _amount_after_label(normalized, label)
        if amount is not None:
            break

    line_items = _extract_line_items(normalized)

    provider_match = re.search(r"^([^\n]{2,80}(?:electricity|power|energy|utility|बिजली|विद्युत|ऊर्जा|वितरण)[^\n]{0,80})$", text, re.IGNORECASE | re.MULTILINE)
    parsed = {
        "is_electricity_bill": is_electricity,
        "provider": provider_match.group(1).strip() if provider_match else None,
        "consumer_number": consumer_match.group(1).strip() if consumer_match else None,
        "bill_date": _date_after_label(normalized, r"(?:bill|billing|issue|invoice|बिल\s*(?:की\s*)?(?:तिथि|दिनांक))"),
        "due_date": _date_after_label(normalized, r"(?:due|payment\s+due|अंतिम\s*तिथि|भुगतान\s*की\s*अंतिम\s*तिथि)"),
        "units_consumed": float(units_match.group(1).replace(",", "")) if units_match else None,
        "amount_due": amount,
        "total_amount": amount,
        "items": line_items,
        "raw_text": text[:30_000],
    }
    has_fields = bool(line_items) or any(parsed[key] is not None for key in ("bill_date", "due_date", "consumer_number", "units_consumed", "amount_due", "total_amount"))
    parsed["status"] = "EXTRACTED" if has_fields else "NEEDS_REVIEW" if text.strip() else "OCR_FAILED"
    return parsed
