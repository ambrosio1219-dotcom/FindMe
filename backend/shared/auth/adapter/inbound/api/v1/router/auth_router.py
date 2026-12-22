# [추가 12/22] auth 라우터(입력 어댑터) = 요청 받기·입력 검증·유스케이스 호출·응답 반환만 한다
# 아직 엔드포인트가 없고 main.py에도 등록하지 않았다
from fastapi import APIRouter

from ......use_cases.interactors.auth_interactor import AuthInteractor
from ......use_cases.ports.input_port import InputPort
from .....outbound.repositories.auth_repository import AuthRepository

router = APIRouter(prefix="/auth")
# 라우터(바깥)가 인터랙터에 저장소(출력 어댑터)를 끼워 조립한다
service: InputPort = AuthInteractor(AuthRepository())
