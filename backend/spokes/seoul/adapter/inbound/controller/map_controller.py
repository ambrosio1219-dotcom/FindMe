from fastapi import APIRouter, HTTPException

from ....domain.model.map_model import DistrictMap
from ....app.service.map_service import MapService

router = APIRouter(prefix="/seoul")
map_service = MapService()


@router.get("/map")
def get_map() -> list[DistrictMap]:
    try:
        return map_service.district_maps()
    except (OSError, KeyError, ValueError) as error:
        raise HTTPException(status_code=500, detail="서울 지도 데이터를 읽을 수 없습니다.") from error
