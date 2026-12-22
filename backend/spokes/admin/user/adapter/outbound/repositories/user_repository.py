# [추가 12/22] user 저장소(출력 어댑터) = Supabase users 표(팀원 계정 18명) 읽기
# DB 호출은 supabase_db.db_request로만 하고, 로그인한 관리자의 토큰을 그대로 넘겨 접근 규칙(RLS: 관리자 이메일만)이 적용되게 한다
from supabase_db import db_request

from ....use_cases.ports.repository_port import (
    RepositoryPort,
    UserAuthError,
    UserForbiddenError,
    UserRequestError,
)

TABLE = "users"
COLUMNS = "id,name,email,team,role"  # 주소록에 필요한 칸만. password_hash는 표의 권한에서도 막혀 있다


class UserRepository(RepositoryPort):

    def __init__(self):
        pass

    async def read_users(self, token: str) -> list[dict]:
        result = await db_request("GET", TABLE, token=token, params={"select": COLUMNS, "order": "id.asc"})
        if result.status_code == 401:
            raise UserAuthError()
        if result.status_code == 403:
            raise UserForbiddenError()
        if not result.is_success:
            raise UserRequestError(f"{result.status_code} {result.text[:300]}")
        return result.json()
