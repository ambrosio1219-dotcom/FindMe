import logging
import os
import re
from html.parser import HTMLParser
from typing import Any

import httpx

from spokes.launcher.inbox.model.inbox_model import (
    ComposeRequest,
    InboxAttachment,
    InboxEmail,
    InboxThread,
    InboxThreadDetail,
    InboxThreadList,
    ReplyRequest,
    ThreadReadResult,
)
from spokes.launcher.mail.model.mail_model import MailResult

# [추가 12/18] 관리자 메일함: Resend 받은편지함(Inboxes) API로 findme@paulrs.com의 대화를 읽고, 답장·새 메일을 보낸다
# 문서 https://resend.com/docs/dashboard/inboxes/introduction · 메일은 Resend가 저장하고 우리는 DB에 따로 두지 않는다
# 읽기까지 하려면 Full access 키가 필요해서, 공개 메일 보내기(RESEND_API_KEY, 보내기 전용)와 다른 키 RESEND_INBOX_API_KEY를 쓴다

logger = logging.getLogger(__name__)

INBOX_ADDRESS = "findme@paulrs.com"  # 받은편지함 주소 (Resend API 경로에 ID 대신 주소를 그대로 쓸 수 있다)
INBOXES_URL = "https://api.resend.com/inboxes"
THREAD_LIMIT = 50  # 목록에 보이는 최근 대화 수
EMAIL_LIMIT = 100  # 대화 하나에서 불러오는 메일 수 (Resend 최대)


class InboxConfigError(Exception):
    """키가 없거나 권한이 없거나 받은편지함이 아직 없음 (503)"""


class InboxNotFoundError(Exception):
    """그 대화·메일이 없음 (404)"""


class InboxRequestError(Exception):
    """Resend에 연결하지 못했거나 Resend가 거절함 (502)"""


# HTML 메일을 글자로: 태그·스크립트·스타일은 버리고 문단·줄바꿈만 살린다 (화면에 HTML을 넣지 않기 위해)
class _TextExtractor(HTMLParser):
    BREAKS = {"br", "p", "div", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "table"}
    HIDDEN = {"script", "style", "head", "title"}

    def __init__(self):
        super().__init__()
        self.parts: list[str] = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.HIDDEN:
            self.hidden += 1
        elif tag in self.BREAKS:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in self.HIDDEN:
            self.hidden = max(0, self.hidden - 1)
        elif tag in self.BREAKS:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def html_to_text(html: str) -> str:
    parser = _TextExtractor()
    parser.feed(html)
    parser.close()
    text = re.sub(r"[ \t]+\n", "\n", "".join(parser.parts))
    return re.sub(r"\n{3,}", "\n\n", text).strip()


# 이 메일에 답장하면 받는 사람 (Resend 답장 API 규칙과 같게: 받은 메일은 회신 주소, 없으면 보낸 사람 / 보낸 메일은 그 받는 사람)
def reply_recipients(item: dict[str, Any]) -> list[str]:
    if item.get("direction") == "outbound":
        return item.get("to") or []
    return item.get("reply_to") or ([item["from"]] if item.get("from") else [])


class InboxService:

    def __init__(self):
        pass

    async def list_threads(self) -> InboxThreadList:
        try:
            data = await self.request("GET", "/threads", params={"folders": "inbox,sent", "limit": THREAD_LIMIT})
        except InboxNotFoundError as error:
            raise InboxConfigError(f"Resend에 받은편지함 {INBOX_ADDRESS}이 없습니다.") from error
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
            for item in data.get("data", [])
        ]
        return InboxThreadList(address=INBOX_ADDRESS, threads=threads)

    async def get_thread(self, thread_id: str) -> InboxThreadDetail:
        data = await self.request("GET", f"/threads/{thread_id}/emails", params={"limit": EMAIL_LIMIT})
        items = sorted(data.get("data", []), key=lambda item: item.get("received_at") or "")  # 오래된 메일부터 (화면에서 위→아래로 읽음)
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
        await self.request("PATCH", f"/threads/{thread_id}", json={"read": True})
        return ThreadReadResult(read=True)

    async def reply(self, thread_id: str, request: ReplyRequest) -> MailResult:
        await self.request("POST", f"/threads/{thread_id}/emails/{request.email_id}/reply", json={"text": request.text})
        return MailResult(sent=True)

    # 새 메일: 받은편지함에 초안을 만든 뒤 보낸다 (그래야 보낸 메일도 이 받은편지함의 대화로 남고, 답장이 같은 대화로 돌아온다)
    async def compose(self, request: ComposeRequest) -> MailResult:
        draft = await self.request("POST", "/drafts", json={"to": [request.to], "subject": request.subject, "text": request.text})
        await self.request("POST", f"/drafts/{draft['id']}/send")
        return MailResult(sent=True)

    async def request(self, method: str, path: str, *, params: dict | None = None, json: dict | None = None) -> dict[str, Any]:
        api_key = os.getenv("RESEND_INBOX_API_KEY", "").strip()
        if not api_key:
            raise InboxConfigError("backend/.env에 RESEND_INBOX_API_KEY가 없습니다.")
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.request(
                    method, f"{INBOXES_URL}/{INBOX_ADDRESS}{path}",
                    headers={"Authorization": f"Bearer {api_key}"}, params=params, json=json,
                )
        except httpx.RequestError as error:
            raise InboxRequestError("Resend에 연결하지 못했습니다.") from error

        if response.status_code == 404:
            raise InboxNotFoundError(path)
        if not response.is_success:
            # 거절 이유는 서버 로그에만 남기고 화면에는 보내지 않는다
            logger.warning("Resend 받은편지함 %s %s 실패 %s: %s", method, path, response.status_code, response.text[:500])
            if response.status_code in (401, 403):
                raise InboxConfigError(f"Resend 응답 {response.status_code} (키 권한 확인)")
            raise InboxRequestError(f"Resend 응답 {response.status_code}")
        return response.json() if response.content else {}
