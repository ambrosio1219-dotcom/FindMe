import base64
import hashlib
import logging
import os
import re
import secrets
from pathlib import Path
from typing import Annotated
from urllib.parse import urlencode

import httpx
import resend  # resend 이메일 전송 API
from dotenv import load_dotenv
from fastapi import Cookie, Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from titanic.controller.titanic_controller import router as titanic_router
from launcher.feature.controller.feature_controller import router as feature_router
from launcher.feature.controller.feature_controller import read_router as feature_read_router
from launcher.seoul.controller.indicator_controller import router as seoul_indicator_router
from launcher.seoul.controller.map_controller import router as seoul_map_router
from launcher.seoul.controller.seoul_controller import router as seoul_router
from launcher.mail.model.mail_model import MailRequest, MailResult
from launcher.mail.service.mail_service import AttachmentError, MailConfigError, MailSendError, MailService
from launcher.inbox.controller.inbox_controller import router as inbox_router
from launcher.inbox.controller.inbox_controller import read_router as inbox_read_router

load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI()
FRONTEND_ORIGINS = [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "https://find-me-ten-eta.vercel.app",  # Vercel 프론트(find-me)
    "https://www.paulrs.com",  # 운영 도메인 (paulrs.com은 www로 리다이렉트)
    "https://paulrs.com",  # 운영 도메인 (www.paulrs.com은 paulrs.com으로 리다이렉트)
    "https://www.paulrs.com",  # 운영 도메인 (API 서버)
]
COOKIE = "naebiseo_access"
GOOGLE_VERIFIER = "naebiseo_google_verifier"  # [추가 12/17] 구글 로그인 시작~콜백 사이에만 쓰는 PKCE 확인값 쿠키
app.add_middleware(
    CORSMiddleware, # 행성, 수독
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(titanic_router)  # GET /titanic (titanic/controller/titanic_controller.py)

CAPITALS = {
    "한국": "서울",
    "대한민국": "서울",
    "미국": "워싱턴 D.C.",
    "일본": "도쿄",
    "중국": "베이징",
}

PLANETS = {
    "수성": "1번째",
    "금성": "2번째",
    "지구": "3번째",
    "화성": "4번째",
    "목성": "5번째",
    "토성": "6번째",
    "천왕성": "7번째",
    "해왕성": "8번째",
}

CURRENCIES = {
    "한국": "원",
    "미국": "달러",
    "일본": "엔",
    "중국": "위안",
    "영국": "파운드",
}

# 수도와 화폐 질문에 공통으로 쓰는 질문 끝맺음
QUESTION_END = (
    r"(?:\s*[는은가])?\s*"
    r"(?:어딘가|어디(?:야|예요|인가|인가요|입니까|인지\s*알려\s*줘)?|"
    r"뭔가|뭐(?:야|예요|죠|인가요)?|무엇(?:인가|인가요|입니까)?|알려\s*줘)?"
    r"\s*[?!.]*"
)

CAPITAL_QUESTION = re.compile(
    r"(대한민국|한국|미국|일본|중국)(?:\s*의)?\s*수도" + QUESTION_END
)

PLANET_QUESTION = re.compile(
    r"(수성|금성|지구|화성|목성|토성|천왕성|해왕성)(?:\s*[는은])?\s*"
    r"(?:몇\s*번째(?:\s*행성)?(?:\s*(?:야|예요|인가|인가요|입니까))?|"
    r"어디(?:야|예요|인가요|입니까|인지\s*알려\s*줘)?|"
    r"뭐(?:야|예요|죠)?|알려\s*줘)?\s*[?!.]*"
)

CURRENCY_QUESTION = re.compile(
    r"(대한민국|한국|미국|일본|중국|영국)(?:\s*의)?\s*(?:화폐\s*단위|화폐|통화)"
    + QUESTION_END
)


class Credentials(BaseModel):
    email: str
    password: str


class Question(BaseModel):
    question: str


def require_frontend(request: Request):
    if request.headers.get("origin") not in FRONTEND_ORIGINS:
        raise HTTPException(403, "허용되지 않은 요청입니다.")


# [추가 12/14] 피처 작업 파일 업로드 /feature/... (launcher/feature/controller/feature_controller.py)
# 파일을 저장하는 POST가 있어서 require_frontend를 건다 (위에서 정의한 뒤에 걸어야 해서 여기서 연결)
app.include_router(feature_router, dependencies=[Depends(require_frontend)])
# [추가 12/17] 피처 작업 조회 GET /feature/files: 상태를 바꾸지 않고, 브라우저는 같은 주소 GET에 Origin을 붙이지 않아서 require_frontend 없이 연결
app.include_router(feature_read_router)
# [추가 12/17] 서울 CCTV 05 지표 GET /seoul/indicators (launcher/seoul/controller/indicator_controller.py): 조회만 해서 require_frontend 없이 연결
app.include_router(seoul_indicator_router)
# [추가 12/18] 서울 CCTV 09 지도 GET /seoul/map (launcher/seoul/controller/map_controller.py, 교수님 코드와 같음): 조회만 해서 require_frontend 없이 연결
app.include_router(seoul_map_router)
# [추가 12/18] 서울 CCTV 09 배분 시뮬레이션 POST /seoul/allocation (launcher/seoul/controller/seoul_controller.py): 계산만 하고 저장하지 않아 require_frontend 없이 연결
app.include_router(seoul_router)


def is_admin(email: str) -> bool:
    # 관리자 이메일은 backend/.env의 ADMIN_EMAIL (비밀번호 확인은 Supabase 로그인이 담당)
    admin_email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    return bool(admin_email) and email.lower() == admin_email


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


async def current_user(naebiseo_access: str | None = Cookie(default=None)):
    if not naebiseo_access:
        raise HTTPException(401, "로그인해 주세요.")
    result = await auth_request("GET", "user", token=naebiseo_access)
    if not result.is_success:
        raise HTTPException(401, "다시 로그인해 주세요.")
    return result.json()


# [추가 12/18] 관리자 전용 엔드포인트에 거는 확인: 로그인한 사용자가 ADMIN_EMAIL이 아니면 403 (화면에서 숨기는 것만으로 막지 않는다)
async def require_admin(user=Depends(current_user)):
    if not is_admin(user["email"]):
        raise HTTPException(403, "관리자만 쓸 수 있습니다.")


# [추가 12/18] 관리자 메일함 /inbox/... (launcher/inbox/controller/inbox_controller.py): 관리자만 쓴다
# 조회 GET은 require_admin만, 상태를 바꾸는 POST(읽음 표시·답장·새 메일)는 require_frontend도 건다 (current_user 뒤에 정의돼서 여기서 연결)
app.include_router(inbox_read_router, dependencies=[Depends(require_admin)])
app.include_router(inbox_router, dependencies=[Depends(require_frontend), Depends(require_admin)])


@app.post("/login", dependencies=[Depends(require_frontend)])
async def login(data: Credentials, response: Response):
    result = await auth_request(
        "POST", "token?grant_type=password", body=data.model_dump()
    )
    if not result.is_success:
        raise HTTPException(401, "이메일 또는 비밀번호를 확인하세요.")
    session = result.json()
    response.set_cookie(
        COOKIE, session["access_token"], httponly=True, samesite="lax",
        max_age=session["expires_in"],
    )
    email = session["user"]["email"]
    return {"email": email, "is_admin": is_admin(email)}


# [추가 12/17] 구글 간편 로그인: 시작(/auth/google)과 콜백(/auth/callback)을 백엔드가 처리하고 토큰은 /login과 같은 쿠키에 넣는다
# 흐름: 버튼 → /auth/google → Supabase → 구글 → Supabase → /auth/callback?code= → 쿠키 → /login (app-shell.tsx가 /ai·/admin으로 옮김)
# origin은 버튼이 보낸 프론트 주소. 허용 목록에 있는 주소로만 돌아가게 한다 (Vercel을 거치면 원래 주소 헤더가 바뀔 수 있어 직접 받음)
@app.get("/auth/google")
def google_login(origin: str):
    if origin not in FRONTEND_ORIGINS:
        raise HTTPException(400, "허용되지 않은 요청입니다.")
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
    response = RedirectResponse(f"{url.rstrip('/')}/auth/v1/authorize?{query}", status_code=302)
    response.set_cookie(GOOGLE_VERIFIER, verifier, httponly=True, samesite="lax", max_age=600)
    return response


@app.get("/auth/callback")
async def google_callback(code: str | None = None, naebiseo_google_verifier: str | None = Cookie(default=None)):
    # 성공·실패 모두 /login으로 보낸다 (상대 주소라 브라우저가 지금 프론트 주소 기준으로 이동)
    # 로그인됐으면 app-shell.tsx가 관리자는 /admin, 그 외는 /ai로 옮기고, 취소·실패면 로그인 화면이 그대로 보인다
    response = RedirectResponse("/login", status_code=302)
    response.delete_cookie(GOOGLE_VERIFIER, httponly=True, samesite="lax")
    if code and naebiseo_google_verifier:
        result = await auth_request(
            "POST", "token?grant_type=pkce",
            body={"auth_code": code, "code_verifier": naebiseo_google_verifier},
        )
        if result.is_success:
            session = result.json()
            response.set_cookie(
                COOKIE, session["access_token"], httponly=True, samesite="lax",
                max_age=session["expires_in"],
            )
    return response


@app.get("/me")
async def me(user=Depends(current_user)):
    return {"email": user["email"], "is_admin": is_admin(user["email"])}


@app.post("/logout", dependencies=[Depends(require_frontend)])
async def logout(response: Response, naebiseo_access: str | None = Cookie(default=None)):
    if naebiseo_access:
        result = await auth_request("POST", "logout?scope=local", token=naebiseo_access)
        if not result.is_success and result.status_code not in (401, 403):
            raise HTTPException(502, "로그아웃에 실패했습니다. 다시 시도하세요.")
    response.delete_cookie(COOKIE, httponly=True, samesite="lax")
    return {"ok": True}


@app.post("/chat", dependencies=[Depends(require_frontend), Depends(current_user)])
def chat(data: Question):
    question = data.question.strip()

    match = CAPITAL_QUESTION.fullmatch(question)
    if match:
        country = match.group(1)
        return {"answer": f"{CAPITALS[country]}입니다."}

    match = PLANET_QUESTION.fullmatch(question)
    if match:
        planet = match.group(1)
        return {"answer": f"태양에서 {PLANETS[planet]} 행성입니다."}

    match = CURRENCY_QUESTION.fullmatch(question)
    if match:
        country = match.group(1)
        if country == "대한민국":
            country = "한국"
        return {"answer": f"{CURRENCIES[country]}입니다."}

    return {"answer": "해당 정보가 없습니다."}


# [수정 12/18] 메일 보내기 POST /send-email: 교수님 프롬프트대로 main.py에 둠 (원래 POST /mail, launcher/mail/controller/mail_controller.py)
# 화면: 푸터 아이콘 줄 마지막 메일 아이콘 → frontend/components/mail-dialog.tsx "메일 보내기" 창
# 로그인 없이 누구나 보낼 수 있어서 require_frontend로 우리 화면에서 온 요청만 받는다
# 글(reply_to·message)은 MailRequest로 검증하고(형식이 틀리면 422), 첨부 검사·발송(Resend)은 MailService(launcher/mail/service/mail_service.py)에 맡긴다
# [사용자 주석 해제 12/18] resend 라이브러리 API 키. 지금 발송은 MailService가 httpx로 같은 RESEND_API_KEY를 읽어 하므로, 이 줄은 아직 발송에 쓰이지 않는다
resend.api_key = os.getenv("RESEND_API_KEY")
logger = logging.getLogger(__name__)
mail_service = MailService()


@app.post("/send-email", response_model=MailResult, dependencies=[Depends(require_frontend)])
async def send_email(
    mail: Annotated[MailRequest, Form()],
    files: Annotated[list[UploadFile] | None, File()] = None,
) -> MailResult:
    try:
        return await mail_service.send(mail, files or [])
    except AttachmentError as error:
        raise HTTPException(400, str(error)) from error
    except MailConfigError as error:
        logger.error("메일 보내기 설정 없음: %s", error)
        raise HTTPException(503, "메일 보내기가 아직 준비되지 않았어요. 주소를 복사해 직접 보내 주세요.") from error
    except MailSendError as error:
        logger.error("메일 보내기 실패: %s", error)
        raise HTTPException(502, "메일을 보내지 못했어요. 잠시 후 다시 시도하거나 주소를 복사해 직접 보내 주세요.") from error