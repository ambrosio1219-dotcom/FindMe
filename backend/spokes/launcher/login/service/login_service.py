# [수정 12/21] 로그인 서비스 = Supabase 인증(/auth/v1) 호출과 로그인 규칙(관리자 판단, 구글 로그인 PKCE). main.py에서 옮김
# 쿠키를 넣고 빼는 일은 컨트롤러가 한다. 토큰은 쿠키에만 두고 응답 본문으로 내보내지 않는다
import base64
import hashlib
import os
import secrets
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException

from spokes.launcher.login.model.login_model import Credentials, LoginUser


class LoginFailedError(Exception):
    """이메일 또는 비밀번호가 틀림"""


class SessionExpiredError(Exception):
    """쿠키의 토큰을 Supabase가 받아 주지 않음 (만료·로그아웃)"""


class LogoutFailedError(Exception):
    """Supabase가 로그아웃을 거절함 (이미 끝난 세션 401·403은 성공으로 본다)"""


def is_admin(email: str) -> bool:
    # 관리자 이메일은 backend/.env의 ADMIN_EMAIL (비밀번호 확인은 Supabase 로그인이 담당)
    admin_email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    return bool(admin_email) and email.lower() == admin_email


# Supabase 인증 호출은 이 함수로만 한다 (DB 호출은 supabase_db.db_request)
async def auth_request(method: str, path: str, *, token=None, body=None):
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise HTTPException(503, "백엔드의 Supabase 환경 변수를 확인하세요.")

    headers = {"apikey": key}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            result = await client.request(
                method, f"{url.rstrip('/')}/auth/v1/{path}",
                headers=headers, json=body,
            )
    except httpx.RequestError as error:
        raise HTTPException(502, "인증 서버에 연결할 수 없습니다.") from error
    if result.status_code == 429:
        raise HTTPException(429, "잠시 후 다시 시도해 주세요.")
    if result.status_code >= 500:
        raise HTTPException(502, "인증 서버 오류입니다.")
    return result


class LoginService:

    def __init__(self):
        pass

    def login_user(self, email: str) -> LoginUser:
        return LoginUser(email=email, is_admin=is_admin(email))

    # 이메일·비밀번호 로그인 → (토큰, 수명(초), 사용자)
    async def login(self, credentials: Credentials) -> tuple[str, int, LoginUser]:
        result = await auth_request("POST", "token?grant_type=password", body=credentials.model_dump())
        if not result.is_success:
            raise LoginFailedError()
        session = result.json()
        return session["access_token"], session["expires_in"], self.login_user(session["user"]["email"])

    # 쿠키의 토큰으로 로그인한 사용자 (Supabase 사용자 정보. 다른 모듈은 email만 쓴다)
    async def current_user(self, token: str) -> dict:
        result = await auth_request("GET", "user", token=token)
        if not result.is_success:
            raise SessionExpiredError()
        return result.json()

    async def logout(self, token: str) -> None:
        result = await auth_request("POST", "logout?scope=local", token=token)
        if not result.is_success and result.status_code not in (401, 403):
            raise LogoutFailedError()

    # [추가 12/17] 구글 로그인 시작 → (Supabase 로그인 주소, PKCE 확인값). origin은 컨트롤러가 허용 목록으로 확인한 프론트 주소
    def start_google_login(self, origin: str) -> tuple[str, str]:
        url = os.getenv("SUPABASE_URL")
        if not url:
            raise HTTPException(503, "백엔드의 Supabase 환경 변수를 확인하세요.")
        # PKCE: 확인값은 이 브라우저 쿠키에만 두고 Supabase에는 해시만 보낸다. 콜백에서 둘이 맞아야 토큰을 준다 (남의 code를 끼워 넣는 공격 방지)
        verifier = secrets.token_urlsafe(64)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        query = urlencode({
            "provider": "google",
            "redirect_to": f"{origin}/api/auth/callback",  # Supabase 대시보드 URL Configuration의 Redirect URLs에 있어야 함
            "code_challenge": challenge,
            "code_challenge_method": "s256",
            # [추가 12/17] 매번 구글 계정 선택 창을 띄운다: 계정이 여러 개인 사람이 고를 수 있고, 로그아웃 뒤 같은 계정으로 바로 들어가지 않게 (Supabase가 구글에 그대로 전달)
            "prompt": "select_account",
        })
        return f"{url.rstrip('/')}/auth/v1/authorize?{query}", verifier

    # 구글 콜백의 code를 토큰으로 바꾼다 → (토큰, 수명(초)). Supabase가 거절하면 None
    async def exchange_google_code(self, code: str, verifier: str) -> tuple[str, int] | None:
        result = await auth_request(
            "POST", "token?grant_type=pkce",
            body={"auth_code": code, "code_verifier": verifier},
        )
        if not result.is_success:
            return None
        session = result.json()
        return session["access_token"], session["expires_in"]
