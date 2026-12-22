# [추가 12/18] 관리자 메일함 라우터(입력 어댑터) = /inbox/... (관리자 사무실 메일함 아이콘 → frontend/components/mail-inbox.tsx)
# findme@paulrs.com 받은편지함(Resend Inboxes)을 읽고 답장·새 메일을 보낸다. 지우기·보관·라벨 같은 기능은 두지 않는다(읽기와 쓰기만)
# 관리자 확인(require_admin)은 main.py가 라우터째로 건다. 조회(GET)는 read_router, 상태를 바꾸는 POST는 router(require_frontend도 걸림)
# [수정 12/22] controller/inbox_controller.py에서 옮김. 라우터가 인터랙터에 Resend 게이트웨이(출력 어댑터)를 끼워 조립한다
import logging
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path

from spokes.guest.mail.use_cases.dtos.mail_dto import MailResult

from ......use_cases.dtos.inbox_dto import (
    ID_PATTERN,
    ComposeRequest,
    InboxThreadDetail,
    InboxThreadList,
    ReplyRequest,
    ThreadReadResult,
)
from ......use_cases.interactors.inbox_interactor import InboxInteractor
from ......use_cases.ports.input_port import InputPort
from ......use_cases.ports.output_port import InboxConfigError, InboxNotFoundError, InboxRequestError
from .....outbound.gateway.resend_inbox_gateway import ResendInboxGateway

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/inbox")
# 브라우저는 같은 주소로 보내는 GET에 Origin 헤더를 붙이지 않아서, 조회는 require_frontend 없는 라우터에 둔다 (feature_router와 같은 방식)
read_router = APIRouter(prefix="/inbox")
inbox_service: InputPort = InboxInteractor(ResendInboxGateway())

ThreadId = Annotated[str, Path(pattern=ID_PATTERN)]


async def run(call):
    try:
        return await call
    except InboxConfigError as error:
        logger.error("메일함 설정 문제: %s", error)
        raise HTTPException(503, "메일함이 아직 연결되지 않았어요. 백엔드 설정을 확인하세요.") from error
    except InboxNotFoundError as error:
        raise HTTPException(404, "메일을 찾을 수 없어요.") from error
    except InboxRequestError as error:
        logger.error("메일함 요청 실패: %s", error)
        raise HTTPException(502, "메일 서버에 연결하지 못했어요. 잠시 후 다시 시도하세요.") from error


@read_router.get("/threads", response_model=InboxThreadList)
async def list_threads() -> InboxThreadList:
    return await run(inbox_service.list_threads())


@read_router.get("/threads/{thread_id}", response_model=InboxThreadDetail)
async def get_thread(thread_id: ThreadId) -> InboxThreadDetail:
    return await run(inbox_service.get_thread(thread_id))


@router.post("/threads/{thread_id}/read", response_model=ThreadReadResult)
async def mark_read(thread_id: ThreadId) -> ThreadReadResult:
    return await run(inbox_service.mark_read(thread_id))


@router.post("/threads/{thread_id}/reply", response_model=MailResult)
async def reply(thread_id: ThreadId, request: ReplyRequest) -> MailResult:
    return await run(inbox_service.reply(thread_id, request))


@router.post("/send", response_model=MailResult)
async def compose(request: ComposeRequest) -> MailResult:
    return await run(inbox_service.compose(request))
