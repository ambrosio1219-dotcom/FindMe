# [추가 12/22] inbox 출력 포트 = 유스케이스가 받은편지함을 읽고 써 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어느 메일 서비스인지는 모른다. 구현은 adapter/outbound/gateway/resend_inbox_gateway.py에 있다
# 예외도 여기 둔다: 게이트웨이가 내고 라우터가 상태 코드로 바꾸므로, 둘 다 import할 수 있는 곳이어야 한다
from abc import ABC, abstractmethod
from typing import Any


class InboxConfigError(Exception):
    """키가 없거나 권한이 없거나 받은편지함이 아직 없음 (503)"""


class InboxNotFoundError(Exception):
    """그 대화·메일이 없음 (404)"""


class InboxRequestError(Exception):
    """Resend에 연결하지 못했거나 Resend가 거절함 (502)"""


class OutputPort(ABC):

    # 최근 대화 목록. 받은편지함이 없으면 InboxConfigError
    @abstractmethod
    async def read_threads(self) -> list[dict[str, Any]]:
        ...

    # 대화 하나의 메일들 (순서는 정해져 있지 않다)
    @abstractmethod
    async def read_emails(self, thread_id: str) -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def mark_read(self, thread_id: str) -> None:
        ...

    # 받는 사람은 메일 서비스가 정한다 (회신 주소, 없으면 보낸 사람)
    @abstractmethod
    async def reply(self, thread_id: str, email_id: str, text: str) -> None:
        ...

    # 초안을 만들고 초안 번호를 돌려준다
    @abstractmethod
    async def create_draft(self, to: list[str], subject: str, text: str) -> str:
        ...

    @abstractmethod
    async def send_draft(self, draft_id: str) -> None:
        ...
