# [추가 12/22] mail 출력 포트 = 유스케이스가 "이 메일을 보내 줘"라고 부탁할 때 쓰는 약속(인터페이스)
# 어느 메일 서비스인지는 모른다. 구현은 adapter/outbound/gateway/resend_mail_gateway.py에 있다
from abc import ABC, abstractmethod


class MailConfigError(Exception):
    """RESEND_API_KEY가 없음 (503)"""


class MailSendError(Exception):
    """Resend에 연결하지 못했거나 Resend가 거절함 (502)"""


class OutputPort(ABC):

    # attachments는 {"filename", "content"(Base64)} 목록. 설정이 없으면 MailConfigError, 못 보내면 MailSendError
    @abstractmethod
    async def send_mail(self, to: list[str], reply_to: str, subject: str, text: str, attachments: list[dict[str, str]]) -> None:
        ...
