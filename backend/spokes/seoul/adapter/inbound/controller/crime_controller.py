# [추가 12/17] crime 컨트롤러 = 요청을 받는 창구. 주소(/crime/...)와 서비스 호출만 두고, 실제 일은 CrimeService에 맡긴다
# 아직 엔드포인트가 없는 자리이고, main.py에도 등록하지 않았다 (엔드포인트를 만들면 app.include_router로 등록)
from fastapi import APIRouter

from spokes.seoul.app.service.crime_service import CrimeService

router = APIRouter(prefix="/crime")
service = CrimeService()
