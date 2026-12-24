# [추가 12/23] workshop 라우터(입력 어댑터) = 라운지·작업장(화면 frontend/components/team-gate.tsx)에 누가 있는지, 작업장 채팅
# 로그인 확인(current_user)은 이메일이 필요해서 여기서 건다. 상태를 바꾸는 POST(router)에는 main.py가 require_frontend를 걸고,
# GET(read_router)에는 걸지 않는다 (브라우저는 같은 주소 GET에 Origin을 붙이지 않음)
import logging
from collections.abc import Awaitable
from typing import Annotated, TypeVar

from fastapi import APIRouter, Cookie, Depends, HTTPException

from spokes.launcher.login.adapter.inbound.api.v1.router.login_router import current_user, require_admin

from ......use_cases.dtos.workshop_dto import (
    ChatMessages,
    ChatRequest,
    LeaveResult,
    Presence,
    PresenceRequest,
    WorkshopMembership,
)
from ......use_cases.interactors.workshop_interactor import WorkshopInteractor
from ......use_cases.ports.input_port import InputPort, NotWorkshopMemberError
from ......use_cases.ports.repository_port import WorkshopAuthError, WorkshopRequestError
from .....outbound.repositories.workshop_repository import WorkshopRepository

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/workshop")
read_router = APIRouter(prefix="/workshop")
workshop_service: InputPort = WorkshopInteractor(WorkshopRepository())

User = Annotated[dict, Depends(current_user)]
Token = Annotated[str, Cookie(alias="naebiseo_access")]
Result = TypeVar("Result")


# 유스케이스가 낸 예외를 상태 코드로 바꾼다 (모든 엔드포인트가 같이 씀). what은 502일 때 안내할 대상
async def answer(work: Awaitable[Result], what: str = "접속 상태를") -> Result:
    try:
        return await work
    except NotWorkshopMemberError as error:
        raise HTTPException(403, "팀원만 들어올 수 있어요.") from error
    except WorkshopAuthError as error:
        raise HTTPException(401, "다시 로그인해 주세요.") from error
    except WorkshopRequestError as error:
        logger.error("라운지·작업장 처리 실패(%s): %s", what, error)
        raise HTTPException(502, f"{what} 확인하지 못했어요. 잠시 후 다시 시도하세요.") from error


@read_router.get("/me", response_model=WorkshopMembership)
async def me(user: User, token: Token = "") -> WorkshopMembership:
    return await answer(workshop_service.find_me(token, user["email"]))


# 관리자 사무실: 지금 누가 들어와 있는지
@read_router.get("/presence", response_model=Presence, dependencies=[Depends(require_admin)])
async def list_present(token: Token = "") -> Presence:
    return await answer(workshop_service.list_present(token))


@router.post("/presence", response_model=Presence)
async def enter(data: PresenceRequest, user: User, token: Token = "") -> Presence:
    return await answer(workshop_service.enter(token, user["email"], data))


@router.post("/leave", response_model=LeaveResult)
async def leave(user: User, token: Token = "") -> LeaveResult:
    await answer(workshop_service.leave(token, user["email"]))
    return LeaveResult(ok=True)


# [추가 12/24] 작업장 채팅: 화면이 5초마다 최근 글을 다시 읽는다
@read_router.get("/messages", response_model=ChatMessages)
async def list_messages(user: User, token: Token = "") -> ChatMessages:
    return await answer(workshop_service.list_messages(token, user["email"]), "채팅을")


@router.post("/messages", response_model=ChatMessages)
async def send_message(data: ChatRequest, user: User, token: Token = "") -> ChatMessages:
    return await answer(workshop_service.send_message(token, user["email"], data), "채팅을")
