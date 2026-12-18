from urllib.parse import quote

from app.providers.base import MessageProvider, ProviderResult


THANK_YOU_TEMPLATE = "नमस्ते {name} जी,\nतमकुहवा ट्रेडर्स से खरीदारी करने के लिए आपका धन्यवाद। हमें आपके विश्वास और सहयोग की बहुत सराहना है। किसी भी सहायता के लिए इसी संदेश का जवाब दें।"


class WaMeProvider(MessageProvider):
    def send(self, phone_e164: str, name: str) -> ProviderResult:
        message = THANK_YOU_TEMPLATE.format(name=name)
        digits = phone_e164.lstrip("+")
        link = f"https://wa.me/{digits}?text={quote(message, safe='')}"
        return ProviderResult(status="PENDING", wa_link=link)
