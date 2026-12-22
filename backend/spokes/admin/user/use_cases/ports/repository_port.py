# [추가 12/22] user 저장소 포트 = 유스케이스가 데이터를 읽어 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어디서 어떻게 읽는지는 모른다. 구현은 adapter/outbound/repositories/user_repository.py에 있다
# 예외도 여기 둔다: 저장소가 내고 라우터가 상태 코드로 바꾸므로, 모두가 import할 수 있는 곳이어야 한다
from abc import ABC, abstractmethod


class UserAuthError(Exception):
    """토큰이 만료돼 Supabase가 거절함 (401)"""


class UserForbiddenError(Exception):
    """접근 규칙에 막힘 (403)"""


class UserRequestError(Exception):
    """그 밖에 Supabase가 거절함 (이유는 서버 로그에만)"""


class RepositoryPort(ABC):

    # 번호 순서대로 모든 회원. 줄은 {"칸 이름": 값} 딕셔너리
    @abstractmethod
    async def read_users(self, token: str) -> list[dict]:
        ...
