# [추가 12/22] inbox DTO = 유스케이스에 들어오고 나가는 데이터 모양 (model/inbox_model.py에서 옮김). 인터랙터와 라우터가 같이 쓴다
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from spokes.guest.mail.use_cases.dtos.mail_dto import EMAIL_PATTERN

# [추가 12/18] 관리자 메일함(findme@paulrs.com 받은편지함, 화면 components/mail-inbox.tsx) 요청·응답 모양
# 프론트 components/mail-inbox.tsx의 타입과 필드명 일치. Resend 응답 원문을 그대로 넘기지 않고 화면에 필요한 것만 고른다

ID_PATTERN = r"^[0-9a-fA-F-]{36}$"  # Resend 대화·메일 ID(UUID) 모양. 다른 값으로 Resend 주소를 만들지 못하게 막는다


# 목록 한 줄 = 대화(스레드) 하나. folder: inbox 받은 메일이 있는 대화 / sent 내가 보내기만 한 대화
class InboxThread(BaseModel):
    id: str
    subject: str | None
    sender: str | None  # 가장 최근 메일의 보낸 사람 (이름 포함일 수 있음)
    recipients: list[str]  # 가장 최근 메일의 받는 사람
    email_count: int
    has_attachment: bool
    read: bool
    received_at: str | None  # ISO 시각 (화면이 한국 시간으로 표시)
    folder: Literal["inbox", "sent"]


class InboxThreadList(BaseModel):
    address: str  # 받은편지함 주소 (findme@paulrs.com)
    threads: list[InboxThread]  # 최근에 오간 대화부터


class InboxAttachment(BaseModel):
    filename: str
    size: int | None


# 대화 안의 메일 한 통. body는 글자만 (HTML 메일이면 백엔드가 태그를 지운 글자)
class InboxEmail(BaseModel):
    id: str
    direction: Literal["inbound", "outbound"]  # inbound 받은 메일 / outbound 이 받은편지함에서 보낸 메일
    sender: str | None
    recipients: list[str]
    subject: str | None
    body: str
    attachments: list[InboxAttachment]  # 이름·크기만 (내려받기는 없음)
    received_at: str | None


# 답장은 대화의 마지막 메일(reply_email_id)에 한다. 받는 사람은 Resend 규칙대로 백엔드가 미리 계산해 보여 준다
# (받은 메일: 회신 주소, 없으면 보낸 사람 / 이 받은편지함이 보낸 메일: 그 메일의 받는 사람)
class InboxThreadDetail(BaseModel):
    id: str
    subject: str | None
    emails: list[InboxEmail]  # 오래된 메일부터
    reply_email_id: str | None
    reply_recipients: list[str]


# POST /inbox/threads/{thread_id}/reply: email_id 메일에 답장. 받는 사람은 Resend가 정한다(회신 주소, 없으면 보낸 사람)
class ReplyRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email_id: str = Field(pattern=ID_PATTERN)
    text: str = Field(min_length=1, max_length=20000)


# POST /inbox/send: 새 메일 (받는 사람 한 명)
class ComposeRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    to: str = Field(max_length=254, pattern=EMAIL_PATTERN)
    subject: str = Field(min_length=1, max_length=200, pattern=r"^[^\r\n]+$")  # 제목에 줄바꿈 금지
    text: str = Field(min_length=1, max_length=20000)


# POST /inbox/threads/{thread_id}/read 응답
class ThreadReadResult(BaseModel):
    read: bool
