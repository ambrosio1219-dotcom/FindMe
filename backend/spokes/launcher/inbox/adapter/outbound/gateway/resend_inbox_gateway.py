# [추가 12/22] Resend 받은편지함(출력 어댑터) = 출력 포트의 약속을 Resend Inboxes API로 지키는 곳 (옛 service/inbox_service.py에서 Resend를 부르는 부분)
# [추가 12/18] 관리자 메일함: Resend 받은편지함(Inboxes) API로 findme@paulrs.com의 대화를 읽고, 답장·새 메일을 보낸다
# 문서 https://resend.com/docs/dashboard/inboxes/introduction · 메일은 Resend가 저장하고 우리는 DB에 따로 두지 않는다
# 읽기까지 하려면 Full access 키가 필요해서, 공개 메일 보내기(RESEND_API_KEY, 보내기 전용)와 다른 키 RESEND_INBOX_API_KEY를 쓴다
import logging
import os
from typing import Any

import httpx

from ....domain.constants.inbox_address import INBOX_ADDRESS
from ....use_cases.ports.output_port import InboxConfigError, InboxNotFoundError, InboxRequestError, OutputPort

logger = logging.getLogger(__name__)

# Resend API 경로에는 받은편지함 ID 대신 주소(INBOX_ADDRESS)를 그대로 쓸 수 있다
INBOXES_URL = "https://api.resend.com/inboxes"
THREAD_LIMIT = 50  # 목록에 보이는 최근 대화 수
EMAIL_LIMIT = 100  # 대화 하나에서 불러오는 메일 수 (Resend 최대)


class ResendInboxGateway(OutputPort):

    def __init__(self):
        pass

    async def read_threads(self) -> list[dict[str, Any]]:
        try:
            data = await self.request("GET", "/threads", params={"folders": "inbox,sent", "limit": THREAD_LIMIT})
        except InboxNotFoundError as error:
            raise InboxConfigError(f"Resend에 받은편지함 {INBOX_ADDRESS}이 없습니다.") from error
        return data.get("data", [])

    async def read_emails(self, thread_id: str) -> list[dict[str, Any]]:
        data = await self.request("GET", f"/threads/{thread_id}/emails", params={"limit": EMAIL_LIMIT})
        return data.get("data", [])

    async def mark_read(self, thread_id: str) -> None:
        await self.request("PATCH", f"/threads/{thread_id}", json={"read": True})

    async def reply(self, thread_id: str, email_id: str, text: str) -> None:
        await self.request("POST", f"/threads/{thread_id}/emails/{email_id}/reply", json={"text": text})

    async def create_draft(self, to: list[str], subject: str, text: str) -> str:
        draft = await self.request("POST", "/drafts", json={"to": to, "subject": subject, "text": text})
        return draft["id"]

    async def send_draft(self, draft_id: str) -> None:
        await self.request("POST", f"/drafts/{draft_id}/send")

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
