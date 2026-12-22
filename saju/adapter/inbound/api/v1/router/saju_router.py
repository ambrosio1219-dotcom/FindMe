# [추가 12/22] saju 라우터(입력 어댑터) = 요청 받기·입력 검증·유스케이스 호출·응답 반환만 한다
# 아직 엔드포인트가 없고 main.py에도 등록하지 않았다
from fastapi import APIRouter

from use_cases.interactors.saju_interactor import SajuInteractor
from use_cases.ports.input_port import InputPort
from adapter.outbound.repositories.saju_repository import SajuRepository

router = APIRouter(prefix="/saju")
# 라우터(바깥)가 인터랙터에 저장소(출력 어댑터)를 끼워 조립한다
service: InputPort = SajuInteractor(SajuRepository())
