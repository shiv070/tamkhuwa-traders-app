from urllib.parse import quote

from app.providers.base import MessageProvider, ProviderResult


THANK_YOU_TEMPLATE = """Thank you {name} for shopping at Tamkhuwa Traders! We truly appreciate your purchase. For any help, just reply to this message.

धन्यवाद {name}, Tamkhuwa Traders से खरीदारी करने के लिए! आपकी खरीदारी की हमें सचमुच सराहना है। किसी सहायता के लिए, इस संदेश का जवाब दें।"""


class WaMeProvider(MessageProvider):
    def send(self, phone_e164: str, name: str) -> ProviderResult:
        message = THANK_YOU_TEMPLATE.format(name=name)
        digits = phone_e164.lstrip("+")
        link = f"https://wa.me/{digits}?text={quote(message, safe='')}"
        return ProviderResult(status="PENDING", wa_link=link)
