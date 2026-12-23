# [추가 12/22] login 입력 포트 = 바깥(라우터)이 로그인 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors/login_interactor.py에 있다
from abc import ABC, abstractmethod

from ..dtos.login_dto import Credentials, LoginUser


class LoginFailedError(Exception):
    """이메일 또는 비밀번호가 틀림"""


class SessionExpiredError(Exception):
    """쿠키의 토큰을 Supabase가 받아 주지 않음 (만료·로그아웃)"""


class LogoutFailedError(Exception):
    """Supabase가 로그아웃을 거절함 (이미 끝난 세션 401·403은 성공으로 본다)"""


class GoogleLinkError(Exception):
    """구글 계정 연결을 시작하지 못함 (Supabase 대시보드의 Allow manual linking이 꺼져 있을 때 등)"""


class InputPort(ABC):

    # 이메일 → 화면에 줄 사용자 (관리자 여부 포함)
    @abstractmethod
    def login_user(self, email: str) -> LoginUser:
        ...

    # 이메일·비밀번호 로그인 → (토큰, 수명(초), 사용자). 틀리면 LoginFailedError
    @abstractmethod
    async def login(self, credentials: Credentials) -> tuple[str, int, LoginUser]:
        ...

    # 쿠키의 토큰으로 로그인한 사용자. 만료됐으면 SessionExpiredError
    @abstractmethod
    async def current_user(self, token: str) -> dict:
        ...

    # 거절되면 LogoutFailedError
    @abstractmethod
    async def logout(self, token: str) -> None:
        ...

    # 구글 로그인 시작 → (로그인 주소, PKCE 확인값)
    @abstractmethod
    def start_google_login(self, origin: str) -> tuple[str, str]:
        ...

    # [추가 12/23] 로그인한 사용자(current_user가 준 것)에게 구글 계정이 연결돼 있는지
    @abstractmethod
    def google_linked(self, user: dict) -> bool:
        ...

    # 구글 계정 연결 시작 → (구글 주소, PKCE 확인값). 거절되면 GoogleLinkError
    @abstractmethod
    async def start_google_link(self, token: str, origin: str) -> tuple[str, str]:
        ...

    # 구글 콜백의 code → (토큰, 수명(초)). 거절되면 None
    @abstractmethod
    async def exchange_google_code(self, code: str, verifier: str) -> tuple[str, int] | None:
        ...
