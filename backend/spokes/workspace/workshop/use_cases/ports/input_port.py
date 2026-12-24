# [추가 12/23] workshop 입력 포트 = 바깥(라우터·에이전트)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors/workshop_interactor.py에 있다. email은 로그인한 사람의 이메일
from abc import ABC, abstractmethod

from ..dtos.workshop_dto import ChatMessages, ChatRequest, Presence, PresenceRequest, WorkshopMembership


class NotWorkshopMemberError(Exception):
    """로그인은 했지만 팀원으로 연결된 계정이 아님"""


class InputPort(ABC):

    # 로그인한 사람이 어느 팀원인지 (팀원이 아니면 member_id가 None)
    @abstractmethod
    async def find_me(self, token: str, email: str) -> WorkshopMembership:
        ...

    # 들어왔거나 계속 있다고 알리고, 지금 있는 팀원을 돌려받는다. 팀원이 아니면 NotWorkshopMemberError
    @abstractmethod
    async def enter(self, token: str, email: str, request: PresenceRequest) -> Presence:
        ...

    # 나갔다고 알린다. 팀원이 아니면 NotWorkshopMemberError
    @abstractmethod
    async def leave(self, token: str, email: str) -> None:
        ...

    # 지금 있는 팀원 (관리자 사무실용)
    @abstractmethod
    async def list_present(self, token: str) -> Presence:
        ...

    # [추가 12/24] 작업장 채팅의 최근 글. 팀원이 아니면 NotWorkshopMemberError
    @abstractmethod
    async def list_messages(self, token: str, email: str) -> ChatMessages:
        ...

    # [추가 12/24] 글을 남기고 최근 글을 돌려받는다. 팀원이 아니면 NotWorkshopMemberError
    @abstractmethod
    async def send_message(self, token: str, email: str, request: ChatRequest) -> ChatMessages:
        ...
