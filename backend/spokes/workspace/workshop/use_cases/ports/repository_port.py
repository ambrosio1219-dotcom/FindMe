# [추가 12/23] workshop 저장소 포트 = 유스케이스가 데이터를 읽고 써 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어디서 어떻게 읽고 쓰는지는 모른다. 구현은 adapter/outbound/repositories/workshop_repository.py에 있다
# 예외도 여기 둔다: 저장소가 내고 라우터가 상태 코드로 바꾸므로, 모두가 import할 수 있는 곳이어야 한다
from abc import ABC, abstractmethod
from datetime import datetime


class WorkshopAuthError(Exception):
    """토큰이 만료돼 Supabase가 거절함 (401)"""


class WorkshopRequestError(Exception):
    """그 밖에 Supabase가 거절함 (이유는 서버 로그에만)"""


class RepositoryPort(ABC):

    # 로그인 이메일(소문자)에 연결된 팀원 {"user_id", "name"}. 연결이 없으면 None
    @abstractmethod
    async def read_member(self, token: str, login_email: str) -> dict | None:
        ...

    # 접속 줄 넣기 (이미 있으면 바꿈): {"user_id", "name", "place", "role", "stacks", "last_seen_at"}
    @abstractmethod
    async def save_presence(self, token: str, row: dict) -> None:
        ...

    @abstractmethod
    async def delete_presence(self, token: str, user_id: int) -> None:
        ...

    # since 뒤에 알린 팀원만, 번호 순서대로
    @abstractmethod
    async def read_present(self, token: str, since: datetime) -> list[dict]:
        ...

    # [추가 12/24] 채팅 글 넣기: {"user_id", "name", "text"}
    @abstractmethod
    async def save_message(self, token: str, row: dict) -> None:
        ...

    # [추가 12/24] 최근 글부터 limit개
    @abstractmethod
    async def read_messages(self, token: str, limit: int) -> list[dict]:
        ...
