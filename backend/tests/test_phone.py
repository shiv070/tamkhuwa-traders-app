import pytest

from app.core.phone import normalize_phone


def test_normalizes_indian_ten_digit_number():
    assert normalize_phone("9876543210") == "+919876543210"


def test_normalizes_plus_prefixed_international_number():
    assert normalize_phone("+1 (415) 555-2671") == "+14155552671"


def test_rejects_invalid_number():
    with pytest.raises(ValueError):
        normalize_phone("12345")
