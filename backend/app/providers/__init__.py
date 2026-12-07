from app.core.config import get_settings
from app.providers.base import MessageProvider
from app.providers.cloud import CloudProvider
from app.providers.wame import WaMeProvider


def get_message_provider() -> MessageProvider:
    settings = get_settings()
    if settings.message_provider.lower() == "cloud":
        return CloudProvider()
    return WaMeProvider()
