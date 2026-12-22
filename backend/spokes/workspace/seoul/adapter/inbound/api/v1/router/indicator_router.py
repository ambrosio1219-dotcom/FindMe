# [추가 12/17] 지표 라우터 = GET /seoul/indicators (05 자치구별 지표와 치안 수요 점수). 계산은 IndicatorInteractor에 맡긴다
# 상태를 바꾸지 않는 GET이고 브라우저는 같은 주소 GET에 Origin을 붙이지 않아서 require_frontend 없이 main.py에 등록한다
import logging

from fastapi import APIRouter, HTTPException

from ......use_cases.ports.input_port import IndicatorUseCase
from ......use_cases.interactors.indicator_interactor import IndicatorInteractor
from .....outbound.repositories.seoul_file_repository import SeoulFileRepository
from ..schema.indicator_schema import IndicatorResult

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/seoul")
# 라우터(바깥)가 인터랙터에 저장소(출력 어댑터)를 끼워 조립한다
service: IndicatorUseCase = IndicatorInteractor(SeoulFileRepository())


@router.get("/indicators", response_model=IndicatorResult)
def get_indicators():
    try:
        return service.read_indicators()
    except (FileNotFoundError, ValueError) as error:
        # 데이터 파일이 없거나 형식이 맞지 않음. 내부 메시지는 로그에만 남기고 화면에는 안내 문구만 보낸다
        logger.exception("서울 CCTV 지표 계산 실패")
        raise HTTPException(503, "서울 CCTV 지표 데이터를 불러오지 못했습니다.") from error
