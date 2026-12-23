# [추가 12/22] login 출력 포트 = 유스케이스가 인증 서버에 부탁할 때 쓰는 약속(인터페이스)
# 어느 인증 서비스인지는 모른다. 구현은 adapter/outbound/gateway/supabase_auth_gateway.py에 있다
from abc import ABC, abstractmethod


class OutputPort(ABC):

    # 로그인 세션 {"access_token", "expires_in", "user"}. 틀리면 None
    @abstractmethod
    async def sign_in(self, credentials: dict) -> dict | None:
        ...

    # [추가 12/23] 로그인 코드를 메일로 보냈으면 True. 등록되지 않은 이메일이면 보내지 않고 True (누가 등록돼 있는지 알려 주지 않는다)
    @abstractmethod
    async def send_code(self, email: str) -> bool:
        ...

    # 메일로 받은 코드 → 로그인 세션. 틀리거나 시간이 지났으면 None
    @abstractmethod
    async def verify_code(self, email: str, code: str) -> dict | None:
        ...

    # 토큰의 사용자 정보. 만료됐으면 None
    @abstractmethod
    async def read_user(self, token: str) -> dict | None:
        ...

    # 로그아웃했으면 True (이미 끝난 세션도 True)
    @abstractmethod
    async def sign_out(self, token: str) -> bool:
        ...

    # 구글 로그인 주소. challenge는 PKCE 확인값의 해시
    @abstractmethod
    def google_authorize_url(self, origin: str, challenge: str) -> str:
        ...

    # [추가 12/23] 로그인한 사용자(token)의 계정에 구글을 연결하러 갈 주소. 거절되면 None
    @abstractmethod
    async def google_link_url(self, token: str, origin: str, challenge: str) -> str | None:
        ...

    # 구글 콜백의 code → 로그인 세션. 거절되면 None
    @abstractmethod
    async def exchange_code(self, code: str, verifier: str) -> dict | None:
        ...
