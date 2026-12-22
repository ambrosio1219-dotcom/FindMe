# [추가 12/22] inbox 인터랙터 = 관리자 메일함 읽기·답장·새 메일의 순서와 응답 매핑 (옛 service/inbox_service.py의 InboxService)
# 메일 서비스와 주고받는 일은 출력 포트에 맡긴다. 무엇을 쓸지는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
from spokes.guest.mail.use_cases.dtos.mail_dto import MailResult

from ...domain.constants.inbox_address import INBOX_ADDRESS
from ...domain.services.thread_service import html_to_text, reply_recipients
from ..dtos.inbox_dto import (
    ComposeRequest,
    InboxAttachment,
    InboxEmail,
    InboxThread,
    InboxThreadDetail,
    InboxThreadList,
    ReplyRequest,
    ThreadReadResult,
)
from ..ports.input_port import InputPort
from ..ports.output_port import OutputPort


class InboxInteractor(InputPort):

    def __init__(self, inbox_gateway: OutputPort):
        self.inbox_gateway = inbox_gateway

    async def list_threads(self) -> InboxThreadList:
        items = await self.inbox_gateway.read_threads()
        threads = [
            InboxThread(
                id=item["id"],
                subject=item.get("subject"),
                sender=item.get("from"),
                recipients=item.get("to") or [],
                email_count=item.get("email_count") or 0,
                has_attachment=bool(item.get("has_attachment")),
                read=bool(item.get("read")),
                received_at=item.get("received_at"),
                folder=item.get("folder", "inbox"),
            )
            for item in items
        ]
        return InboxThreadList(address=INBOX_ADDRESS, threads=threads)

    async def get_thread(self, thread_id: str) -> InboxThreadDetail:
        items = await self.inbox_gateway.read_emails(thread_id)
        items = sorted(items, key=lambda item: item.get("received_at") or "")  # 오래된 메일부터 (화면에서 위→아래로 읽음)
        emails = [
            InboxEmail(
                id=item["id"],
                direction=item["direction"],
                sender=item.get("from"),
                recipients=item.get("to") or [],
                subject=item.get("subject"),
                body=item.get("text") or html_to_text(item.get("html") or ""),
                attachments=[
                    InboxAttachment(filename=file.get("filename") or "첨부 파일", size=file.get("size"))
                    for file in item.get("attachments") or []
                ],
                received_at=item.get("received_at"),
            )
            for item in items
        ]
        last = items[-1] if items else None
        return InboxThreadDetail(
            id=thread_id,
            subject=emails[0].subject if emails else None,
            emails=emails,
            reply_email_id=last["id"] if last else None,
            reply_recipients=reply_recipients(last) if last else [],
        )

    async def mark_read(self, thread_id: str) -> ThreadReadResult:
        await self.inbox_gateway.mark_read(thread_id)
        return ThreadReadResult(read=True)

    async def reply(self, thread_id: str, request: ReplyRequest) -> MailResult:
        await self.inbox_gateway.reply(thread_id, request.email_id, request.text)
        return MailResult(sent=True)

    # 새 메일: 받은편지함에 초안을 만든 뒤 보낸다 (그래야 보낸 메일도 이 받은편지함의 대화로 남고, 답장이 같은 대화로 돌아온다)
    async def compose(self, request: ComposeRequest) -> MailResult:
        draft_id = await self.inbox_gateway.create_draft([request.to], request.subject, request.text)
        await self.inbox_gateway.send_draft(draft_id)
        return MailResult(sent=True)
