# [추가 12/22] mail 인터랙터 = 첨부 검사 → 받는 사람·제목·내용 정하기 → 보내기 (옛 service/mail_service.py의 MailService)
# 실제로 보내는 일은 출력 포트에 맡긴다. 무엇으로 보낼지는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
import base64
import os
from pathlib import Path

from rate_limit import RateLimit

from ..dtos.mail_dto import MailRequest, MailResult
from ..ports.input_port import AttachedFile, AttachmentError, InputPort
from ..ports.output_port import OutputPort

MAIL_TO = "findme@paulrs.com"  # 받는 주소 = 사이트 메일함 ([수정 12/21] Cloudflare 이메일 라우팅이 Resend 받은편지함으로 전달)
MAX_FILES = 3
MAX_TOTAL_BYTES = 4 * 1024 * 1024  # 첨부 합계 4MB: Vercel 서버리스 함수의 요청 본문 한도(4.5MB)보다 작게
ALLOWED_EXTENSIONS = {  # 이미지 또는 PDF·TXT·DOC·HWP (프론트 파일 선택 창의 accept와 같은 목록)
    ".jpg", ".jpeg", ".png", ".gif", ".webp",
    ".pdf", ".txt", ".doc", ".docx", ".hwp", ".hwpx",
}
# [추가 12/23] 문의는 모두 합쳐 하루 20통까지. 메일 서비스의 하루 한도를 로그인 코드 메일과 같이 쓰므로 문의가 다 쓰지 않게 한다
MAIL_LIMIT = RateLimit(limit=20, seconds=24 * 60 * 60, message="오늘은 문의 메일을 더 보낼 수 없어요. 주소를 복사해 직접 보내 주세요.")


class MailInteractor(InputPort):

    def __init__(self, mail_gateway: OutputPort):
        self.mail_gateway = mail_gateway

    async def send(self, request: MailRequest, files: list[AttachedFile]) -> MailResult:
        attachments = await self.read_attachments(files)

        # [추가 12/21] 홈페이지 문의는 사이트 메일함(findme@)과 관리자 Gmail(ADMIN_EMAIL) 두 곳에 보낸다. 비어 있으면 findme@만
        recipients = [MAIL_TO]
        admin_email = os.getenv("ADMIN_EMAIL", "").strip()
        if admin_email:
            recipients.append(admin_email)

        MAIL_LIMIT.use()  # 형식·첨부가 틀린 요청은 세지 않는다
        await self.mail_gateway.send_mail(
            to=recipients,
            reply_to=request.reply_to,
            subject=f"[FindMe 문의] {request.reply_to}",
            text=f"회신받을 이메일: {request.reply_to}\n\n{request.message}",
            attachments=attachments,
        )
        return MailResult(sent=True)

    # 첨부 파일 검사 후 {filename, content(Base64)}로 바꾼다
    async def read_attachments(self, files: list[AttachedFile]) -> list[dict[str, str]]:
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
