import base64
import logging
import os
from pathlib import Path

import httpx
from fastapi import UploadFile

from spokes.launcher.mail.model.mail_model import MailRequest, MailResult

# [추가 12/18] 메일 보내기: Resend 메일 API(https://resend.com/docs/api-reference/emails/send-email)로
# 사이트 문의 주소 findme@paulrs.com에 보낸다. 답장은 사용자가 적은 이메일로 가게 Reply-To를 붙인다
# API 키는 backend/.env(운영은 Vercel 백엔드 환경 변수)의 RESEND_API_KEY. 보내는 주소의 도메인(paulrs.com)이 Resend에서 인증돼 있어야 한다

logger = logging.getLogger(__name__)

RESEND_URL = "https://api.resend.com/emails"
MAIL_TO = "findme@paulrs.com"  # 받는 주소 = 사이트 메일함 ([수정 12/21] Cloudflare 이메일 라우팅이 Resend 받은편지함으로 전달)
MAIL_FROM = "FindMe 문의 <noreply@paulrs.com>"  # 보내는 주소 (답장은 Reply-To로 가서 이 주소로는 받지 않는다)
MAX_FILES = 3
MAX_TOTAL_BYTES = 4 * 1024 * 1024  # 첨부 합계 4MB: Vercel 서버리스 함수의 요청 본문 한도(4.5MB)보다 작게
ALLOWED_EXTENSIONS = {  # 이미지 또는 PDF·TXT·DOC·HWP (프론트 파일 선택 창의 accept와 같은 목록)
    ".jpg", ".jpeg", ".png", ".gif", ".webp",
    ".pdf", ".txt", ".doc", ".docx", ".hwp", ".hwpx",
}


class AttachmentError(Exception):
    """화면에서 고칠 수 있는 첨부 파일 문제 (400). 우리가 쓴 안내 문구라 화면에 그대로 보낸다"""


class MailConfigError(Exception):
    """RESEND_API_KEY가 없음 (503)"""


class MailSendError(Exception):
    """Resend에 연결하지 못했거나 Resend가 거절함 (502)"""


class MailService:

    def __init__(self):
        pass

    async def send(self, request: MailRequest, files: list[UploadFile]) -> MailResult:
        attachments = await self.read_attachments(files)
        api_key = os.getenv("RESEND_API_KEY", "").strip()
        if not api_key:
            raise MailConfigError("backend/.env에 RESEND_API_KEY가 없습니다.")

        # [추가 12/21] 홈페이지 문의는 사이트 메일함(findme@)과 관리자 Gmail(ADMIN_EMAIL) 두 곳에 보낸다. 비어 있으면 findme@만
        recipients = [MAIL_TO]
        admin_email = os.getenv("ADMIN_EMAIL", "").strip()
        if admin_email:
            recipients.append(admin_email)

        payload = {
            "from": MAIL_FROM,
            "to": recipients,
            "reply_to": request.reply_to,
            "subject": f"[FindMe 문의] {request.reply_to}",
            "text": f"회신받을 이메일: {request.reply_to}\n\n{request.message}",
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
        return MailResult(sent=True)

    # 첨부 파일 검사 후 Resend 형식({filename, content(Base64)})으로 바꾼다
    async def read_attachments(self, files: list[UploadFile]) -> list[dict[str, str]]:
        if len(files) > MAX_FILES:
            raise AttachmentError(f"첨부 파일은 최대 {MAX_FILES}개까지 보낼 수 있어요.")
        attachments = []
        total = 0
        for file in files:
            filename = Path(file.filename or "").name  # 폴더 경로가 붙어 와도 파일 이름만
            if Path(filename).suffix.lower() not in ALLOWED_EXTENSIONS:
                raise AttachmentError("이미지 또는 PDF·TXT·DOC·HWP 파일만 첨부할 수 있어요.")
            content = await file.read()
            total += len(content)
            if total > MAX_TOTAL_BYTES:
                raise AttachmentError("첨부 파일은 모두 합쳐 4MB까지 보낼 수 있어요.")
            attachments.append({"filename": filename, "content": base64.b64encode(content).decode("ascii")})
        return attachments
