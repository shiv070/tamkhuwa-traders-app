from abc import ABC, abstractmethod


class ProviderResult:
    def __init__(self, status: str, wa_link: str | None = None, message_id: str | None = None, error_reason: str | None = None):
        self.status = status
        self.wa_link = wa_link
        self.message_id = message_id
        self.error_reason = error_reason


class MessageProvider(ABC):
    @abstractmethod
    def send(self, phone_e164: str, name: str) -> ProviderResult:
        raise NotImplementedError
