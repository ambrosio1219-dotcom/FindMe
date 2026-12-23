import logging
import os
import re
from pathlib import Path
from typing import Annotated

import resend  # resend 이메일 전송 API
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from spokes.workspace.titanic.adapter.inbound.api.v1.router.titanic_router import router as titanic_router
from spokes.launcher.feature.adapter.inbound.api.v1.router.feature_router import router as feature_router
from spokes.launcher.feature.adapter.inbound.api.v1.router.feature_router import read_router as feature_read_router
from spokes.workspace.seoul.adapter.inbound.api.v1.router.indicator_router import router as seoul_indicator_router
from spokes.workspace.seoul.adapter.inbound.api.v1.router.map_router import router as seoul_map_router
from spokes.workspace.seoul.adapter.inbound.api.v1.router.seoul_router import router as seoul_router
from spokes.guest.mail.adapter.inbound.api.v1.router.mail_router import service as mail_service
from spokes.guest.mail.use_cases.dtos.mail_dto import MailRequest, MailResult
from spokes.guest.mail.use_cases.ports.input_port import AttachmentError
from spokes.guest.mail.use_cases.ports.output_port import MailConfigError, MailSendError
from spokes.launcher.inbox.adapter.inbound.api.v1.router.inbox_router import router as inbox_router
from spokes.launcher.inbox.adapter.inbound.api.v1.router.inbox_router import read_router as inbox_read_router
from spokes.guest.persona.adapter.inbound.api.v1.router.persona_router import router as persona_router
from spokes.guest.persona.adapter.inbound.api.v1.router.persona_router import read_router as persona_read_router
from spokes.guest.persona.adapter.inbound.api.v1.router.persona_router import public_router as persona_public_router
from spokes.admin.user.adapter.inbound.api.v1.router.user_router import read_router as user_read_router
from spokes.workspace.workshop.adapter.inbound.api.v1.router.workshop_router import router as workshop_router
from spokes.workspace.workshop.adapter.inbound.api.v1.router.workshop_router import read_router as workshop_read_router
# [수정 12/21] 로그인·로그아웃·로그인 확인·구글 로그인은 launcher/login으로 옮김. current_user·require_admin은 다른 라우터에도 걸어서 불러온다
from spokes.launcher.login.adapter.inbound.api.v1.router.login_router import router as login_router
from spokes.launcher.login.adapter.inbound.api.v1.router.login_router import read_router as login_read_router
from spokes.launcher.login.adapter.inbound.api.v1.router.login_router import current_user, require_admin
from frontend_origins import FRONTEND_ORIGINS  # [수정 12/21] 프론트 주소 허용 목록은 frontend_origins.py로 옮김

load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI()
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


class Question(BaseModel):
    question: str


def require_frontend(request: Request):
    if request.headers.get("origin") not in FRONTEND_ORIGINS:
        raise HTTPException(403, "허용되지 않은 요청입니다.")


# [추가 12/14] 피처 작업 파일 업로드 /feature/... (launcher/feature/adapter/inbound/api/v1/router/feature_router.py)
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


# [추가 12/18] 관리자 메일함 /inbox/... (launcher/inbox/adapter/inbound/api/v1/router/inbox_router.py): 관리자만 쓴다
# 조회 GET은 require_admin만, 상태를 바꾸는 POST(읽음 표시·답장·새 메일)는 require_frontend도 건다
app.include_router(inbox_read_router, dependencies=[Depends(require_admin)])
app.include_router(inbox_router, dependencies=[Depends(require_frontend), Depends(require_admin)])
# [추가 12/21] 페르소나 관리 /personas (guest/persona/adapter/inbound/api/v1/router/persona_router.py): 관리자만. Supabase personas 표를 관리자 토큰으로 읽고 쓴다
# 조회 GET은 require_admin만, 추가·수정 POST는 require_frontend도 건다
app.include_router(persona_read_router, dependencies=[Depends(require_admin)])
app.include_router(persona_router, dependencies=[Depends(require_frontend), Depends(require_admin)])
# [추가 12/21] 손님 페이지용 공개 페르소나 GET /personas/public: 누구나 (공개한 줄만, 조회라 require_frontend 없음)
app.include_router(persona_public_router)
# [추가 12/22] 관리자 주소록 GET /users (admin/user/adapter/inbound/api/v1/router/user_router.py): 관리자만. Supabase users 표를 관리자 토큰으로 읽는다 (조회라 require_frontend 없음)
app.include_router(user_read_router, dependencies=[Depends(require_admin)])
# [추가 12/23] 라운지·작업장 접속 /workshop/... (workspace/workshop/adapter/inbound/api/v1/router/workshop_router.py): 팀원만. 로그인·팀원·관리자 확인은 라우터 안에서 한다
# 조회 GET은 require_frontend 없이, 들어옴·나감을 알리는 POST는 require_frontend를 건다
app.include_router(workshop_router, dependencies=[Depends(require_frontend)])
app.include_router(workshop_read_router)


# [수정 12/21] 로그인 /login·/login/code·/login/code/verify·/logout·/auth/google/link(POST, require_frontend)과 /me·/auth/google·/auth/google/link·/auth/callback(GET): launcher/login/adapter/inbound/api/v1/router/login_router.py
app.include_router(login_router, dependencies=[Depends(require_frontend)])
app.include_router(login_read_router)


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
# 글(reply_to·message)은 MailRequest로 검증하고(형식이 틀리면 422), 첨부 검사·발송(Resend)은 MailInteractor(guest/mail/use_cases/interactors/mail_interactor.py)에 맡긴다
# [사용자 주석 해제 12/18] resend 라이브러리 API 키. 지금 발송은 guest/mail의 ResendMailGateway가 httpx로 같은 RESEND_API_KEY를 읽어 하므로, 이 줄은 아직 발송에 쓰이지 않는다
resend.api_key = os.getenv("RESEND_API_KEY")
logger = logging.getLogger(__name__)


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