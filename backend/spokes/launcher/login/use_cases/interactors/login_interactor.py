# [수정 12/22] 로그인 인터랙터 = 로그인 규칙(관리자 판단, 구글 로그인 PKCE)과 순서 (옛 service/login_service.py의 LoginService)
# 인증 서버 호출은 출력 포트에 맡긴다. 무엇을 쓸지는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
# 쿠키를 넣고 빼는 일은 라우터가 한다. 토큰은 쿠키에만 두고 응답 본문으로 내보내지 않는다
import base64
import hashlib
import os
import secrets

from ..dtos.login_dto import CodeCredentials, CodeRequest, Credentials, LoginUser
from ..ports.input_port import (
    CodeNotAllowedError,
    CodeSendError,
    GoogleLinkError,
    InputPort,
    LoginFailedError,
    LogoutFailedError,
    SessionExpiredError,
)
from ..ports.output_port import OutputPort


def is_admin(email: str) -> bool:
    # 관리자 이메일은 backend/.env의 ADMIN_EMAIL (비밀번호 확인은 Supabase 로그인이 담당)
    admin_email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    return bool(admin_email) and email.lower() == admin_email


# PKCE: 확인값은 이 브라우저 쿠키에만 두고 Supabase에는 해시만 보낸다. 콜백에서 둘이 맞아야 토큰을 준다 (남의 code를 끼워 넣는 공격 방지)
def new_verifier() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return verifier, challenge


class LoginInteractor(InputPort):

    def __init__(self, auth_gateway: OutputPort):
        self.auth_gateway = auth_gateway

    def login_user(self, email: str) -> LoginUser:
        return LoginUser(email=email, is_admin=is_admin(email))

    # 이메일·비밀번호 로그인 → (토큰, 수명(초), 사용자)
    async def login(self, credentials: Credentials) -> tuple[str, int, LoginUser]:
        session = await self.auth_gateway.sign_in(credentials.model_dump())
        if session is None:
            raise LoginFailedError()
        return session["access_token"], session["expires_in"], self.login_user(session["user"]["email"])

    # [추가 12/23] 최초 로그인: 등록된 이메일로 6자리 코드를 받아 비밀번호 없이 들어온다. 들어온 뒤 라운지에서 구글을 연결하면 그다음부터는 구글로 로그인한다
    async def send_login_code(self, request: CodeRequest) -> None:
        if not await self.auth_gateway.send_code(request.email):
            raise CodeSendError()

    async def login_with_code(self, credentials: CodeCredentials) -> tuple[str, int, LoginUser]:
        session = await self.auth_gateway.verify_code(credentials.email, credentials.code)
        if session is None:
            raise LoginFailedError()
        token = session["access_token"]
        # 6자리는 여러 번 찍어 맞힐 수 있어서, 구글을 연결한 계정(관리자 포함)에는 코드가 맞아도 들여보내지 않고 방금 생긴 세션을 끝낸다
        if self.google_linked(await self.current_user(token)):
            await self.logout(token)
            raise CodeNotAllowedError()
        return token, session["expires_in"], self.login_user(session["user"]["email"])

    # 쿠키의 토큰으로 로그인한 사용자 (Supabase 사용자 정보. 다른 모듈은 email만 쓴다)
    async def current_user(self, token: str) -> dict:
        user = await self.auth_gateway.read_user(token)
        if user is None:
            raise SessionExpiredError()
        return user

    async def logout(self, token: str) -> None:
        if not await self.auth_gateway.sign_out(token):
            raise LogoutFailedError()

    # [추가 12/17] 구글 로그인 시작 → (Supabase 로그인 주소, PKCE 확인값). origin은 라우터가 허용 목록으로 확인한 프론트 주소
    def start_google_login(self, origin: str) -> tuple[str, str]:
        verifier, challenge = new_verifier()
        return self.auth_gateway.google_authorize_url(origin, challenge), verifier

    # [추가 12/23] 구글 계정 연결: 도메인 이메일로 처음 로그인한 팀원이 자기 Gmail을 연결해 두면, 다음부터 "Google로 로그인"으로 같은 계정에 들어온다
    # 구글은 Gmail 주소만 알려 줘서, 연결하지 않고 구글로 로그인하면 다른 계정이 된다. 연결해도 계정의 이메일(도메인 주소)은 그대로다
    def google_linked(self, user: dict) -> bool:
        return any(identity["provider"] == "google" for identity in user.get("identities") or [])

    async def start_google_link(self, token: str, origin: str) -> tuple[str, str]:
        verifier, challenge = new_verifier()
        url = await self.auth_gateway.google_link_url(token, origin, challenge)
        if url is None:
            raise GoogleLinkError()
        return url, verifier

    # 구글 콜백의 code를 토큰으로 바꾼다 → (토큰, 수명(초)). Supabase가 거절하면 None
    async def exchange_google_code(self, code: str, verifier: str) -> tuple[str, int] | None:
        session = await self.auth_gateway.exchange_code(code, verifier)
        if session is None:
            return None
        return session["access_token"], session["expires_in"]
