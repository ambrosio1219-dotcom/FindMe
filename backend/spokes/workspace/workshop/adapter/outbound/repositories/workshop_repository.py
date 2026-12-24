# [추가 12/23] workshop 저장소(출력 어댑터) = Supabase 표 세 개
#   workshop_members: 로그인 이메일 → users 표 번호와 보일 이름. users 표의 이메일은 로그인에 쓰는 이메일과 달라서 따로 둔 연결 표 (줄 추가는 Supabase에서만)
#   workshop_presence: 지금 라운지·작업장에 있는 팀원 (한 사람에 한 줄)
#   [추가 12/24] workshop_messages: 작업장 채팅 글 (번호와 시각은 DB가 붙임)
# DB 호출은 supabase_db.db_request로만 하고, 본인 토큰을 그대로 넘겨 접근 규칙(RLS: 연결 표는 자기 줄만, 접속·채팅 표는 팀원만 읽고 자기 줄만 쓰기)이 적용되게 한다
from datetime import datetime

import httpx

from supabase_db import db_request

from ....use_cases.ports.repository_port import RepositoryPort, WorkshopAuthError, WorkshopRequestError

MEMBERS = "workshop_members"
PRESENCE = "workshop_presence"
MESSAGES = "workshop_messages"


def check(result: httpx.Response) -> httpx.Response:
    if result.status_code == 401:
        raise WorkshopAuthError()
    if not result.is_success:
        raise WorkshopRequestError(f"{result.status_code} {result.text[:300]}")
    return result


class WorkshopRepository(RepositoryPort):

    def __init__(self):
        pass

    async def read_member(self, token: str, login_email: str) -> dict | None:
        params = {"select": "user_id,name", "login_email": f"eq.{login_email}"}
        rows = check(await db_request("GET", MEMBERS, token=token, params=params)).json()
        return rows[0] if rows else None

    async def save_presence(self, token: str, row: dict) -> None:
        check(await db_request(
            "POST", PRESENCE, token=token, params={"on_conflict": "user_id"}, body=row, prefer="resolution=merge-duplicates",
        ))

    async def delete_presence(self, token: str, user_id: int) -> None:
        check(await db_request("DELETE", PRESENCE, token=token, params={"user_id": f"eq.{user_id}"}))

    async def read_present(self, token: str, since: datetime) -> list[dict]:
        params = {"select": "user_id,name,place,role,stacks", "last_seen_at": f"gt.{since.isoformat()}", "order": "user_id.asc"}
        return check(await db_request("GET", PRESENCE, token=token, params=params)).json()

    async def save_message(self, token: str, row: dict) -> None:
        check(await db_request("POST", MESSAGES, token=token, body=row))

    async def read_messages(self, token: str, limit: int) -> list[dict]:
        params = {"select": "id,user_id,name,text,created_at", "order": "id.desc", "limit": str(limit)}
        return check(await db_request("GET", MESSAGES, token=token, params=params)).json()
