# [추가 12/18] 서울 라우터 = POST /seoul/allocation (09 시뮬레이션 설정 → 검거율 최대화 25개 구 신규 CCTV 배분)
# [수정 12/18] 교수님 c68fd6b의 seoul_controller.py처럼 AllocationParams를 받아 유스케이스에 넘긴다
# 계산만 하고 저장하지 않아서(상태를 바꾸지 않음) require_frontend 없이 main.py에 등록한다. 계산은 AllocationInteractor에 맡긴다
import logging

from fastapi import APIRouter, HTTPException

from rate_limit import RateLimit

from ......domain.builders.allocation_builder import AllocationConditionError
from ......use_cases.ports.input_port import AllocationUseCase
from ......use_cases.interactors.allocation_interactor import AllocationInteractor
from .....outbound.repositories.seoul_file_repository import SeoulFileRepository
from ..schema.allocation_schema import AllocationParams, AllocationResult

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/seoul")
# 라우터(바깥)가 인터랙터에 저장소(출력 어댑터)를 끼워 조립한다
seoul_service: AllocationUseCase = AllocationInteractor(SeoulFileRepository())
# [추가 12/23] 로그인 없이 누구나 부를 수 있는 무거운 계산이라, 모두 합쳐 10분에 60번까지만 계산한다
ALLOCATION_LIMIT = RateLimit(limit=60, seconds=10 * 60, message="지금은 계산 요청이 많아요. 잠시 후 다시 시도해 주세요.")


@router.post("/allocation", response_model=AllocationResult)
def post_allocation(params: AllocationParams):
    ALLOCATION_LIMIT.use()
    try:
        return seoul_service.allocate(**params.model_dump())
    except AllocationConditionError as error:
        # 화면에서 고칠 수 있는 조건 오류: 우리가 쓴 안내 문구라 그대로 보낸다
        raise HTTPException(status_code=400, detail=str(error)) from error
    except (OSError, KeyError, ValueError) as error:
        logger.exception("서울 CCTV 배분 계산 실패")
        raise HTTPException(status_code=500, detail="서울 CCTV 배분을 계산할 수 없습니다.") from error
