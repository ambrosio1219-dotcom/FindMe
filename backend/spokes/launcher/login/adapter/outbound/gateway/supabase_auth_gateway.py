# [수정 12/22] Supabase 인증(출력 어댑터) = 출력 포트의 약속을 Supabase 인증(/auth/v1)으로 지키는 곳 (옛 service/login_service.py에서 Supabase를 부르는 부분)
import logging
import os
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException

from ....use_cases.ports.output_port import OutputPort

logger = logging.getLogger(__name__)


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


# 구글로 보낼 때 붙이는 값 (로그인과 계정 연결이 같이 씀)
def google_query(origin: str, challenge: str) -> dict[str, str]:
    return {
        "provider": "google",
        "redirect_to": f"{origin}/api/auth/callback",  # Supabase 대시보드 URL Configuration의 Redirect URLs에 있어야 함
        "code_challenge": challenge,
        "code_challenge_method": "s256",
        # [추가 12/17] 매번 구글 계정 선택 창을 띄운다: 계정이 여러 개인 사람이 고를 수 있고, 로그아웃 뒤 같은 계정으로 바로 들어가지 않게 (Supabase가 구글에 그대로 전달)
        "prompt": "select_account",
    }


class SupabaseAuthGateway(OutputPort):

    def __init__(self):
        pass

    async def sign_in(self, credentials: dict) -> dict | None:
        result = await auth_request("POST", "token?grant_type=password", body=credentials)
        return result.json() if result.is_success else None

    # [추가 12/23] 로그인 코드 메일. Supabase 대시보드에 메일 서버(SMTP, Resend)를 연결하고 "Magic link or OTP" 메일 문구에 {{ .Token }}을 넣어 두어야 한다
    async def send_code(self, email: str) -> bool:
        result = await auth_request("POST", "otp", body={"email": email, "create_user": False})  # 새 계정은 만들지 않는다
        if result.is_success or result.json().get("error_code") == "otp_disabled":  # otp_disabled = 등록되지 않은 이메일
            return True
        logger.error("로그인 코드 보내기 실패: %s %s", result.status_code, result.text[:300])
        return False

    async def verify_code(self, email: str, code: str) -> dict | None:
        result = await auth_request("POST", "verify", body={"type": "email", "email": email, "token": code})
        return result.json() if result.is_success else None

    async def read_user(self, token: str) -> dict | None:
        result = await auth_request("GET", "user", token=token)
        return result.json() if result.is_success else None

    # 이미 끝난 세션(401·403)은 로그아웃된 것으로 본다
    async def sign_out(self, token: str) -> bool:
        result = await auth_request("POST", "logout?scope=local", token=token)
        return result.is_success or result.status_code in (401, 403)

    # [추가 12/17] 구글 로그인 주소
    def google_authorize_url(self, origin: str, challenge: str) -> str:
        url = os.getenv("SUPABASE_URL")
        if not url:
            raise HTTPException(503, "백엔드의 Supabase 환경 변수를 확인하세요.")
        return f"{url.rstrip('/')}/auth/v1/authorize?{urlencode(google_query(origin, challenge))}"

    # [추가 12/23] 구글 계정 연결 주소. Supabase 대시보드에서 Allow manual linking을 켜 두어야 한다 (꺼져 있으면 404)
    async def google_link_url(self, token: str, origin: str, challenge: str) -> str | None:
        query = urlencode({**google_query(origin, challenge), "skip_http_redirect": "true"})  # 바로 이동시키지 않고 주소를 본문으로 받는다
        result = await auth_request("GET", f"user/identities/authorize?{query}", token=token)
        if not result.is_success:
            logger.error("구글 계정 연결 시작 실패: %s %s", result.status_code, result.text[:300])
            return None
        return result.json()["url"]

    async def exchange_code(self, code: str, verifier: str) -> dict | None:
        result = await auth_request(
            "POST", "token?grant_type=pkce",
            body={"auth_code": code, "code_verifier": verifier},
        )
        return result.json() if result.is_success else None
