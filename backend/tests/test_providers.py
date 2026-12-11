import httpx

from app.core.config import get_settings
from app.providers.cloud import CloudProvider
from app.providers.wame import WaMeProvider


def test_wame_provider_creates_link():
    result = WaMeProvider().send("+919876543210", "Ravi")
    assert result.status == "PENDING"
    assert result.wa_link.startswith("https://wa.me/919876543210?text=")


def test_cloud_provider_stores_message_id(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "whatsapp_cloud_token", "test-token")
    monkeypatch.setattr(settings, "whatsapp_phone_number_id", "123456")
    monkeypatch.setattr(settings, "whatsapp_template_name", "thank_you")
    monkeypatch.setattr(settings, "whatsapp_template_language", "hi")
    monkeypatch.setattr(settings, "whatsapp_cloud_api_version", "v25.0")

    class MockResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"messages": [{"id": "wamid_123"}]}

    captured = {}
    def mock_post(*args, **kwargs):
        captured.update(kwargs)
        return MockResponse()

    monkeypatch.setattr(httpx, "post", mock_post)
    result = CloudProvider().send("+919876543210", "Ravi")
    assert result.status == "SENT"
    assert result.message_id == "wamid_123"
    body = captured["json"]
    parameter = body["template"]["components"][0]["parameters"][0]
    assert parameter["parameter_name"] == "customer_name"
    assert parameter["text"] == "Ravi"


def test_cloud_provider_handles_http_failure(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "whatsapp_cloud_token", "test-token")
    monkeypatch.setattr(settings, "whatsapp_phone_number_id", "123456")
    monkeypatch.setattr(settings, "whatsapp_template_name", "thank_you")

    def fail(*args, **kwargs):
        raise httpx.ConnectError("offline")

    monkeypatch.setattr(httpx, "post", fail)
    result = CloudProvider().send("+919876543210", "Ravi")
    assert result.status == "FAILED"
    assert "request failed" in result.error_reason.lower()
