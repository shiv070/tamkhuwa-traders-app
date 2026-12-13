import httpx

from app.core.config import get_settings
from app.providers.base import MessageProvider, ProviderResult


class CloudProvider(MessageProvider):
    def send(self, phone_e164: str, name: str) -> ProviderResult:
        settings = get_settings()
        if not all([settings.whatsapp_cloud_token, settings.whatsapp_phone_number_id, settings.whatsapp_template_name]):
            return ProviderResult(status="FAILED", error_reason="WhatsApp Cloud configuration is incomplete")

        body_parameter: dict[str, str] = {"type": "text", "text": name}
        if settings.whatsapp_template_parameter_name:
            body_parameter["parameter_name"] = settings.whatsapp_template_parameter_name

        payload: dict = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": phone_e164.lstrip("+"),
            "type": "template",
            "template": {
                "name": settings.whatsapp_template_name,
                "language": {"code": settings.whatsapp_template_language},
                "components": [{"type": "body", "parameters": [body_parameter]}],
            },
        }
        if settings.whatsapp_template_image_url:
            payload["template"].setdefault("components", []).insert(0, {
                "type": "header",
                "parameters": [{"type": "image", "image": {"link": settings.whatsapp_template_image_url}}],
            })

        try:
            response = httpx.post(
                f"https://graph.facebook.com/{settings.whatsapp_cloud_api_version}/{settings.whatsapp_phone_number_id}/messages",
                headers={"Authorization": f"Bearer {settings.whatsapp_cloud_token}", "Content-Type": "application/json"},
                json=payload,
                timeout=20,
            )
            response.raise_for_status()
            data = response.json()
            message_id = data.get("messages", [{}])[0].get("id")
            if not message_id:
                return ProviderResult(status="FAILED", error_reason="WhatsApp returned no message id")
            return ProviderResult(status="SENT", message_id=message_id)
        except httpx.HTTPStatusError as exc:
            try:
                details = exc.response.json()
                reason = details.get("error", {}).get("message")
            except ValueError:
                reason = None
            return ProviderResult(status="FAILED", error_reason=reason or f"WhatsApp API returned HTTP {exc.response.status_code}")
        except httpx.HTTPError as exc:
            return ProviderResult(status="FAILED", error_reason=f"WhatsApp API request failed: {exc.__class__.__name__}")
