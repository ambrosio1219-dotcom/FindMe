# [추가 12/21] 페르소나 서비스 = Supabase personas 표 읽기·추가·수정과 응답 매핑
# DB 호출은 supabase_db.db_request로만 하고, 로그인한 관리자의 토큰을 그대로 넘겨 접근 규칙(RLS: 관리자 이메일만)이 적용되게 한다
# Supabase 응답 원문은 넘기지 않고 Persona 모델에 있는 칸만 고른다
from httpx import Response

from spokes.launcher.persona.model.persona_model import (
    Persona,
    PersonaList,
    PersonaRequest,
    PersonaServiceName,
    PublicPersona,
    PublicPersonaList,
)
from supabase_db import db_request

TABLE = "personas"
COLUMNS = "id,name,service,tone,introduction,is_public"  # 화면에 필요한 칸만 (created_at은 정렬에만)
RETURN_ROW = "return=representation"  # 추가·수정한 줄을 돌려받는다
PUBLIC_COLUMNS = "id,name,tone,introduction"  # 손님 페이지에 보여 줄 칸만


class PersonaAuthError(Exception):
    """토큰이 만료돼 Supabase가 거절함 (401)"""


class PersonaForbiddenError(Exception):
    """접근 규칙에 막힘: 관리자 이메일이 아님 (403)"""


class PersonaNotFoundError(Exception):
    """수정할 페르소나가 없음"""


class PersonaRequestError(Exception):
    """그 밖에 Supabase가 거절함 (이유는 서버 로그에만)"""


class PersonaService:

    def __init__(self):
        pass

    async def list_personas(self, token: str) -> PersonaList:
        result = await db_request("GET", TABLE, token=token, params={"select": COLUMNS, "order": "created_at.asc"})
        return PersonaList(personas=[Persona(**row) for row in rows_of(result)])

    # [추가 12/21] 손님 페이지(사주 등)용: 그 페이지를 맡은 공개 페르소나. 로그인과 상관없이 토큰 없이(anon) 읽는다
    # Supabase 접근 규칙도 anon에게 공개 줄만 보여 주지만, 조건에도 is_public을 넣어 두 번 막는다
    async def list_public_personas(self, service: PersonaServiceName) -> PublicPersonaList:
        result = await db_request("GET", TABLE, params={
            "select": PUBLIC_COLUMNS, "service": f"eq.{service}", "is_public": "eq.true", "order": "created_at.asc",
        })
        return PublicPersonaList(personas=[PublicPersona(**row) for row in rows_of(result)])

    async def create_persona(self, token: str, request: PersonaRequest) -> Persona:
        result = await db_request(
            "POST", TABLE, token=token, params={"select": COLUMNS}, body=request.model_dump(), prefer=RETURN_ROW,
        )
        return Persona(**rows_of(result)[0])

    async def update_persona(self, token: str, persona_id: str, request: PersonaRequest) -> Persona:
        result = await db_request(
            "PATCH", TABLE, token=token, params={"id": f"eq.{persona_id}", "select": COLUMNS},
            body=request.model_dump(), prefer=RETURN_ROW,
        )
        rows = rows_of(result)
        if not rows:
            raise PersonaNotFoundError(persona_id)  # 없는 번호
        return Persona(**rows[0])


def rows_of(result: Response) -> list[dict]:
    if result.status_code == 401:
        raise PersonaAuthError()
    if result.status_code == 403:
        raise PersonaForbiddenError()
    if not result.is_success:
        raise PersonaRequestError(f"{result.status_code} {result.text[:300]}")
    return result.json()
