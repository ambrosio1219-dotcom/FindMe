# [추가 12/21] Supabase 데이터베이스 호출(REST /rest/v1/...) = 백엔드의 DB 호출은 이 함수로만 한다 (AGENTS.md 1. 데이터 흐름 규칙)
# 인증 호출 auth_request()(launcher/login/adapter/outbound/gateway/supabase_auth_gateway.py)와 같은 방식. 로그인한 사용자의 access token을 Authorization: Bearer로 보내 Supabase 접근 규칙(RLS)이 적용되게 한다
# RLS를 우회하는 service_role(secret) 키는 쓰지 않는다. main.py에 두면 launcher 모듈이 main을 다시 불러와 순환 import가 되어 따로 뺐다
import os

import httpx
from fastapi import HTTPException


async def db_request(
    method: str,
    path: str,
    *,
    token: str | None = None,
    params: dict[str, str] | None = None,
    body: dict | None = None,
    prefer: str | None = None,
) -> httpx.Response:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise HTTPException(503, "백엔드의 Supabase 환경 변수를 확인하세요.")

    # [수정 12/21] token이 없으면(로그인 안 한 손님용 공개 조회) 공개 키만 보낸다 → Supabase는 anon 역할로 보고 접근 규칙을 적용
    headers = {"apikey": key}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if prefer:
        headers["Prefer"] = prefer  # 예: return=representation (추가·수정한 줄을 돌려받음)

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            result = await client.request(
                method, f"{url.rstrip('/')}/rest/v1/{path}",
                headers=headers, params=params, json=body,
            )
    except httpx.RequestError as error:
        raise HTTPException(502, "데이터베이스에 연결할 수 없습니다.") from error
    if result.status_code == 429:
        raise HTTPException(429, "잠시 후 다시 시도해 주세요.")
    if result.status_code >= 500:
        raise HTTPException(502, "데이터베이스 오류입니다.")
    return result
