# [추가 12/22] user 라우터(입력 어댑터) = GET /users (관리자 주소록 페이지 frontend/components/address-book.tsx)
# 관리자 확인(require_admin)은 main.py가 라우터째로 건다. 조회만 있어 require_frontend는 걸지 않는다 (브라우저는 같은 주소 GET에 Origin을 붙이지 않음)
# 로그인 쿠키의 토큰을 유스케이스에 넘겨 Supabase 접근 규칙이 관리자 본인 기준으로 적용되게 한다
import logging
from typing import Annotated

from fastapi import APIRouter, Cookie, HTTPException

from ......use_cases.dtos.user_dto import AddressBook
from ......use_cases.interactors.user_interactor import UserInteractor
from ......use_cases.ports.input_port import InputPort
from ......use_cases.ports.repository_port import UserAuthError, UserForbiddenError, UserRequestError
from .....outbound.repositories.user_repository import UserRepository

logger = logging.getLogger(__name__)

read_router = APIRouter(prefix="/users")
user_service: InputPort = UserInteractor(UserRepository())

Token = Annotated[str, Cookie(alias="naebiseo_access")]  # require_admin이 먼저 확인해서 여기 올 때는 늘 있다


@read_router.get("", response_model=AddressBook)
async def list_users(token: Token) -> AddressBook:
    try:
        return await user_service.list_users(token)
    except UserAuthError as error:
        raise HTTPException(401, "다시 로그인해 주세요.") from error
    except UserForbiddenError as error:
        raise HTTPException(403, "관리자만 볼 수 있습니다.") from error
    except UserRequestError as error:
        logger.error("주소록 읽기 실패: %s", error)
        raise HTTPException(502, "주소록을 불러오지 못했어요. 잠시 후 다시 시도하세요.") from error
