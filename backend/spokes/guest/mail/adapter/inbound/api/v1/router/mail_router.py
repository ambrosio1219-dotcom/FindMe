# [추가 12/22] mail 라우터(입력 어댑터) 자리. POST /send-email은 교수님 프롬프트대로 main.py에 두어서 여기에는 아직 엔드포인트가 없다
# 여기서는 인터랙터에 메일 보내기(출력 어댑터)를 끼워 조립하고, main.py가 이 service를 가져다 쓴다
from fastapi import APIRouter

from ......use_cases.interactors.mail_interactor import MailInteractor
from ......use_cases.ports.input_port import InputPort
from .....outbound.gateway.resend_mail_gateway import ResendMailGateway

router = APIRouter(prefix="/mail")
service: InputPort = MailInteractor(ResendMailGateway())
