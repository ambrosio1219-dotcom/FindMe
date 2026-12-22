# [추가 12/22] mail 입력 포트 = 바깥(main.py의 POST /send-email)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors/mail_interactor.py에 있다
from abc import ABC, abstractmethod
from typing import Protocol

from ..dtos.mail_dto import MailRequest, MailResult


class AttachmentError(Exception):
    """화면에서 고칠 수 있는 첨부 파일 문제 (400). 우리가 쓴 안내 문구라 화면에 그대로 보낸다"""


# 첨부 파일 하나의 모양. FastAPI의 UploadFile이 이 모양과 맞아서 받은 파일을 그대로 넘기면 된다 (유스케이스는 FastAPI를 모른다)
class AttachedFile(Protocol):
    filename: str | None

    async def read(self) -> bytes:
        ...


class InputPort(ABC):

    # 첨부가 잘못되면 AttachmentError, 설정이 없으면 MailConfigError, 못 보내면 MailSendError
    @abstractmethod
    async def send(self, request: MailRequest, files: list[AttachedFile]) -> MailResult:
        ...
