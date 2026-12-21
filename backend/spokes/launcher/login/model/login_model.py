# [수정 12/21] 로그인 요청·응답 모양 (main.py에서 옮김). 화면 frontend/lib/api.ts의 User 타입({email, is_admin})과 필드명 같음
# 교수님 파일과 같은 이름(LoginUser·LogoutResult)을 쓰되, 우리는 이메일 로그인이고 역할(role) 대신 관리자 여부(is_admin)를 돌려준다
from pydantic import BaseModel


# POST /login 본문 (교수님은 학생 아이디 로그인 StudentLogin)
class Credentials(BaseModel):
    email: str
    password: str


# /login·/me 응답. 토큰은 httpOnly 쿠키로만 주고 본문에 넣지 않는다
class LoginUser(BaseModel):
    email: str
    is_admin: bool


# /logout 응답
class LogoutResult(BaseModel):
    ok: bool
