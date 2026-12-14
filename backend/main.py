import os
import re
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import Cookie, Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from titanic.controller.titanic_controller import router as titanic_router
from launcher.feature.controller.feature_controller import router as feature_router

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
app.add_middleware(
    CORSMiddleware,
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