# [추가 12/18] 서울 컨트롤러 = POST /seoul/allocation (09 시뮬레이션 설정 → 검거율 최대화 25개 구 신규 CCTV 배분)
# [수정 12/18] 교수님 c68fd6b의 seoul_controller.py처럼 AllocationParams를 받아 SeoulService에 그대로 넘긴다
# 계산만 하고 저장하지 않아서(상태를 바꾸지 않음) require_frontend 없이 main.py에 등록한다. 계산은 SeoulService에 맡긴다
import logging

from fastapi import APIRouter, HTTPException

from ....domain.builder.allocation_builder import AllocationConditionError
from ....domain.model.allocation_request import AllocationParams
from ....domain.model.allocation_result import AllocationResult
from ....app.service.seoul_service import SeoulService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/seoul")
seoul_service = SeoulService()


@router.post("/allocation")
def post_allocation(params: AllocationParams) -> AllocationResult:
    try:
        return seoul_service.allocate(params)
    except AllocationConditionError as error:
        # 화면에서 고칠 수 있는 조건 오류: 우리가 쓴 안내 문구라 그대로 보낸다
        raise HTTPException(status_code=400, detail=str(error)) from error
    except (OSError, KeyError, ValueError) as error:
        logger.exception("서울 CCTV 배분 계산 실패")
        raise HTTPException(status_code=500, detail="서울 CCTV 배분을 계산할 수 없습니다.") from error
