# [추가 12/22] persona 저장소 포트 = 유스케이스가 데이터를 읽고 써 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어디서(파일·DB) 어떻게 읽는지는 모른다. 구현은 adapter/outbound/repositories/persona_repository.py에 있다
# 예외도 여기 둔다: 저장소와 인터랙터가 내고 라우터가 상태 코드로 바꾸므로, 모두가 import할 수 있는 곳이어야 한다
from abc import ABC, abstractmethod


class PersonaAuthError(Exception):
    """토큰이 만료돼 Supabase가 거절함 (401)"""


class PersonaForbiddenError(Exception):
    """접근 규칙에 막힘: 관리자 이메일이 아님 (403)"""


class PersonaNotFoundError(Exception):
    """수정할 페르소나가 없음"""


class PersonaRequestError(Exception):
    """그 밖에 Supabase가 거절함 (이유는 서버 로그에만)"""


# 줄은 모두 {"칸 이름": 값} 딕셔너리로 주고받는다
class RepositoryPort(ABC):

    # 만든 순서대로 모든 페르소나
    @abstractmethod
    async def read_personas(self, token: str) -> list[dict]:
        ...

    # 그 페이지를 맡은 공개 페르소나 (로그인과 상관없이 토큰 없이 읽는다)
    @abstractmethod
    async def read_public_personas(self, service: str) -> list[dict]:
        ...

    # 추가한 줄을 돌려준다
    @abstractmethod
    async def insert_persona(self, token: str, values: dict) -> list[dict]:
        ...

    # 고친 줄을 돌려준다. 없는 번호면 빈 목록
    @abstractmethod
    async def update_persona(self, token: str, persona_id: str, values: dict) -> list[dict]:
        ...
