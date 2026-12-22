# [추가 12/22] Resend 메일 보내기(출력 어댑터) = 출력 포트의 약속을 Resend 메일 API로 지키는 곳 (옛 service/mail_service.py에서 Resend를 부르는 부분)
# [추가 12/18] 메일 보내기: Resend 메일 API(https://resend.com/docs/api-reference/emails/send-email)로
# 사이트 문의 주소 findme@paulrs.com에 보낸다. 답장은 사용자가 적은 이메일로 가게 Reply-To를 붙인다
# API 키는 backend/.env(운영은 Vercel 백엔드 환경 변수)의 RESEND_API_KEY. 보내는 주소의 도메인(paulrs.com)이 Resend에서 인증돼 있어야 한다
import logging
import os

import httpx

from ....use_cases.ports.output_port import MailConfigError, MailSendError, OutputPort

logger = logging.getLogger(__name__)

RESEND_URL = "https://api.resend.com/emails"
MAIL_FROM = "FindMe 문의 <noreply@paulrs.com>"  # 보내는 주소 (답장은 Reply-To로 가서 이 주소로는 받지 않는다)


class ResendMailGateway(OutputPort):

    def __init__(self):
        pass

    async def send_mail(self, to: list[str], reply_to: str, subject: str, text: str, attachments: list[dict[str, str]]) -> None:
        api_key = os.getenv("RESEND_API_KEY", "").strip()
        if not api_key:
            raise MailConfigError("backend/.env에 RESEND_API_KEY가 없습니다.")

        payload = {
            "from": MAIL_FROM,
            "to": to,
            "reply_to": reply_to,
            "subject": subject,
            "text": text,
        }
        if attachments:
            payload["attachments"] = attachments

        try:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.post(
                    RESEND_URL, headers={"Authorization": f"Bearer {api_key}"}, json=payload,
                )
        except httpx.RequestError as error:
            raise MailSendError("Resend에 연결하지 못했습니다.") from error
        if not response.is_success:
            # 거절 이유(도메인 미인증, 하루 한도 초과 등)는 서버 로그에만 남기고 화면에는 보내지 않는다
            logger.warning("Resend 메일 보내기 실패 %s: %s", response.status_code, response.text[:500])
            raise MailSendError(f"Resend 응답 {response.status_code}")
