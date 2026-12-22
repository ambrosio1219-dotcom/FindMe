from fastapi import APIRouter, HTTPException

from ......use_cases.ports.input_port import MapUseCase
from ......use_cases.interactors.map_interactor import MapInteractor
from .....outbound.repositories.seoul_file_repository import SeoulFileRepository
from ..schema.map_schema import DistrictMap

router = APIRouter(prefix="/seoul")
# 라우터(바깥)가 인터랙터에 저장소(출력 어댑터)를 끼워 조립한다
map_service: MapUseCase = MapInteractor(SeoulFileRepository())


@router.get("/map", response_model=list[DistrictMap])
def get_map():
    try:
        return map_service.district_maps()
    except (OSError, KeyError, ValueError) as error:
        raise HTTPException(status_code=500, detail="서울 지도 데이터를 읽을 수 없습니다.") from error
