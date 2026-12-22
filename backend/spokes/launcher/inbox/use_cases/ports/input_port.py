# [추가 12/22] inbox 입력 포트 = 바깥(라우터)이 관리자 메일함 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors/inbox_interactor.py에 있다
from abc import ABC, abstractmethod

from spokes.guest.mail.use_cases.dtos.mail_dto import MailResult

from ..dtos.inbox_dto import ComposeRequest, InboxThreadDetail, InboxThreadList, ReplyRequest, ThreadReadResult


class InputPort(ABC):

    @abstractmethod
    async def list_threads(self) -> InboxThreadList:
        ...

    @abstractmethod
    async def get_thread(self, thread_id: str) -> InboxThreadDetail:
        ...

    @abstractmethod
    async def mark_read(self, thread_id: str) -> ThreadReadResult:
        ...

    @abstractmethod
    async def reply(self, thread_id: str, request: ReplyRequest) -> MailResult:
        ...

    @abstractmethod
    async def compose(self, request: ComposeRequest) -> MailResult:
        ...
