import re


def normalize_phone(value: str, default_country_code: str = "+91") -> str:
    raw = value.strip()
    digits = re.sub(r"[^0-9+]", "", raw)

    if digits.startswith("+"):
        normalized = "+" + re.sub(r"[^0-9]", "", digits)
        if len(normalized) < 9 or len(normalized) > 16:
            raise ValueError("Mobile number must include a valid international country code")
        return normalized

    local_digits = re.sub(r"[^0-9]", "", digits)
    if len(local_digits) == 10 and local_digits[0] in "6789":
        return default_country_code + local_digits
    if len(local_digits) == 12 and local_digits.startswith("91"):
        return "+" + local_digits
    raise ValueError("Enter a 10-digit Indian number or a full international number")
