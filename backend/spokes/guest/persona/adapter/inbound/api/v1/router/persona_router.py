# [추가 12/21] 페르소나 라우터(입력 어댑터) = /personas (관리자 페르소나 관리 페이지 frontend/components/persona-manager.tsx)
# 관리자 확인(require_admin)은 main.py가 라우터째로 건다. 조회(GET)는 read_router, 추가·수정 POST는 router(require_frontend도 걸림)
# [추가 12/21] 손님 페이지용 공개 조회 GET /personas/public은 public_router (로그인 불필요, 관리자 확인 없음)
# [수정 12/22] controller/persona_controller.py에서 옮김. 라우터가 인터랙터에 저장소(출력 어댑터)를 끼워 조립한다
# 로그인 쿠키의 토큰을 유스케이스에 넘겨 Supabase 접근 규칙이 관리자 본인 기준으로 적용되게 한다
import logging
from typing import Annotated

from fastapi import APIRouter, Cookie, HTTPException, Path, Query

from ......use_cases.dtos.persona_dto import (
    ID_PATTERN,
    Persona,
    PersonaList,
    PersonaRequest,
    PersonaServiceName,
    PublicPersonaList,
)
from ......use_cases.interactors.persona_interactor import PersonaInteractor
from ......use_cases.ports.input_port import InputPort
from ......use_cases.ports.repository_port import (
    PersonaAuthError,
    PersonaForbiddenError,
    PersonaNotFoundError,
    PersonaRequestError,
)
from .....outbound.repositories.persona_repository import PersonaRepository

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/personas")
# 브라우저는 같은 주소로 보내는 GET에 Origin 헤더를 붙이지 않아서, 조회는 require_frontend 없는 라우터에 둔다 (inbox와 같은 방식)
read_router = APIRouter(prefix="/personas")
public_router = APIRouter(prefix="/personas")  # 누구나 (main.py에서 의존성 없이 등록)
persona_service: InputPort = PersonaInteractor(PersonaRepository())

PersonaId = Annotated[str, Path(pattern=ID_PATTERN)]
Token = Annotated[str, Cookie(alias="naebiseo_access")]  # require_admin이 먼저 확인해서 여기 올 때는 늘 있다


async def run(call):
    try:
        return await call
    except PersonaAuthError as error:
        raise HTTPException(401, "다시 로그인해 주세요.") from error
    except PersonaForbiddenError as error:
        raise HTTPException(403, "관리자만 쓸 수 있습니다.") from error
    except PersonaNotFoundError as error:
        raise HTTPException(404, "페르소나를 찾을 수 없어요.") from error
    except PersonaRequestError as error:
        logger.error("페르소나 요청 실패: %s", error)
        raise HTTPException(502, "페르소나를 불러오거나 저장하지 못했어요. 잠시 후 다시 시도하세요.") from error


@read_router.get("", response_model=PersonaList)
async def list_personas(token: Token) -> PersonaList:
    return await run(persona_service.list_personas(token))


# 손님 페이지(예: 사주 → service=saju)에 보여 줄 공개 페르소나
@public_router.get("/public", response_model=PublicPersonaList)
async def list_public_personas(service: Annotated[PersonaServiceName, Query()]) -> PublicPersonaList:
    return await run(persona_service.list_public_personas(service))


@router.post("", response_model=Persona)
async def create_persona(request: PersonaRequest, token: Token) -> Persona:
    return await run(persona_service.create_persona(token, request))


@router.post("/{persona_id}", response_model=Persona)
async def update_persona(persona_id: PersonaId, request: PersonaRequest, token: Token) -> Persona:
    return await run(persona_service.update_persona(token, persona_id, request))
