# [수정 12/22] Supabase 인증(출력 어댑터) = 출력 포트의 약속을 Supabase 인증(/auth/v1)으로 지키는 곳 (옛 service/login_service.py에서 Supabase를 부르는 부분)
import os
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException

from ....use_cases.ports.output_port import OutputPort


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


class SupabaseAuthGateway(OutputPort):

    def __init__(self):
        pass

    async def sign_in(self, credentials: dict) -> dict | None:
        result = await auth_request("POST", "token?grant_type=password", body=credentials)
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
        query = urlencode({
            "provider": "google",
            "redirect_to": f"{origin}/api/auth/callback",  # Supabase 대시보드 URL Configuration의 Redirect URLs에 있어야 함
            "code_challenge": challenge,
            "code_challenge_method": "s256",
            # [추가 12/17] 매번 구글 계정 선택 창을 띄운다: 계정이 여러 개인 사람이 고를 수 있고, 로그아웃 뒤 같은 계정으로 바로 들어가지 않게 (Supabase가 구글에 그대로 전달)
            "prompt": "select_account",
        })
        return f"{url.rstrip('/')}/auth/v1/authorize?{query}"

    async def exchange_code(self, code: str, verifier: str) -> dict | None:
        result = await auth_request(
            "POST", "token?grant_type=pkce",
            body={"auth_code": code, "code_verifier": verifier},
        )
        return result.json() if result.is_success else None
