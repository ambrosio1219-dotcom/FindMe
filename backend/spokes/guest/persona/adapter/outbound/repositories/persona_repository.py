# [추가 12/22] persona 저장소(출력 어댑터) = Supabase personas 표 읽기·추가·수정 (옛 service/persona_service.py의 DB 호출 부분)
# DB 호출은 supabase_db.db_request로만 하고, 로그인한 관리자의 토큰을 그대로 넘겨 접근 규칙(RLS: 관리자 이메일만)이 적용되게 한다
from httpx import Response

from supabase_db import db_request

from ....use_cases.ports.repository_port import (
    PersonaAuthError,
    PersonaForbiddenError,
    PersonaRequestError,
    RepositoryPort,
)

TABLE = "personas"
COLUMNS = "id,name,service,tone,introduction,is_public"  # 화면에 필요한 칸만 (created_at은 정렬에만)
RETURN_ROW = "return=representation"  # 추가·수정한 줄을 돌려받는다
PUBLIC_COLUMNS = "id,name,tone,introduction"  # 손님 페이지에 보여 줄 칸만


class PersonaRepository(RepositoryPort):

    def __init__(self):
        pass

    async def read_personas(self, token: str) -> list[dict]:
        result = await db_request("GET", TABLE, token=token, params={"select": COLUMNS, "order": "created_at.asc"})
        return rows_of(result)

    # [추가 12/21] 손님 페이지(사주 등)용. 로그인과 상관없이 토큰 없이(anon) 읽는다
    # Supabase 접근 규칙도 anon에게 공개 줄만 보여 주지만, 조건에도 is_public을 넣어 두 번 막는다
    async def read_public_personas(self, service: str) -> list[dict]:
        result = await db_request("GET", TABLE, params={
            "select": PUBLIC_COLUMNS, "service": f"eq.{service}", "is_public": "eq.true", "order": "created_at.asc",
        })
        return rows_of(result)

    async def insert_persona(self, token: str, values: dict) -> list[dict]:
        result = await db_request(
            "POST", TABLE, token=token, params={"select": COLUMNS}, body=values, prefer=RETURN_ROW,
        )
        return rows_of(result)

    async def update_persona(self, token: str, persona_id: str, values: dict) -> list[dict]:
        result = await db_request(
            "PATCH", TABLE, token=token, params={"id": f"eq.{persona_id}", "select": COLUMNS},
            body=values, prefer=RETURN_ROW,
        )
        return rows_of(result)


def rows_of(result: Response) -> list[dict]:
    if result.status_code == 401:
        raise PersonaAuthError()
    if result.status_code == 403:
        raise PersonaForbiddenError()
    if not result.is_success:
        raise PersonaRequestError(f"{result.status_code} {result.text[:300]}")
    return result.json()
