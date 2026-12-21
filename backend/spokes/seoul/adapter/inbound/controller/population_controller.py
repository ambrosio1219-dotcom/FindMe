# [추가 12/17] population 컨트롤러 = 요청을 받는 창구. 주소(/population/...)와 서비스 호출만 두고, 실제 일은 PopulationService에 맡긴다
# 아직 엔드포인트가 없는 자리이고, main.py에도 등록하지 않았다 (엔드포인트를 만들면 app.include_router로 등록)
from fastapi import APIRouter

from spokes.seoul.app.service.population_service import PopulationService

router = APIRouter(prefix="/population")
service = PopulationService()
