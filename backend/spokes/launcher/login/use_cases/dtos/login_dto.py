# [추가 12/22] login DTO = 유스케이스에 들어오고 나가는 데이터 모양 (model/login_model.py에서 옮김). 인터랙터와 라우터가 같이 쓴다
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


# [추가 12/23] GET /auth/google/link 응답: 로그인한 계정에 구글 계정이 연결돼 있는지. 화면 frontend/components/google-link.tsx와 필드명 같음
class GoogleLinkStatus(BaseModel):
    linked: bool


# POST /auth/google/link 응답: 화면이 이동할 구글 주소
class GoogleLinkStart(BaseModel):
    url: str
