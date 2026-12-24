# [추가 12/23] 라운지·작업장(화면 frontend/components/lounge.tsx, workshop.tsx) 요청·응답 모양. 프론트 타입(lib/presence-store.ts)과 필드명 일치
from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, StringConstraints, model_validator

from ...domain.constants.workshop_role import RoleId
from ...domain.constants.workshop_stack import StackId

Place = Literal["lounge", "workshop"]


# GET /workshop/me
class WorkshopMembership(BaseModel):
    member_id: int | None  # users 표 번호 = 캐릭터 번호(frontend/components/lounge-members.ts). 팀원이 아니면 None


# POST /workshop/presence 본문: 지금 있는 곳과 고른 역할. [수정 12/24] 스택은 역할에 더하는 것이라 여러 개 고르거나 안 골라도 된다
class PresenceRequest(BaseModel):
    place: Place
    role: RoleId | None = None
    stacks: list[StackId] = Field(default=[], max_length=20)

    @model_validator(mode="after")
    def require_role_in_workshop(self) -> Self:
        if self.place == "workshop" and self.role is None:
            raise ValueError("작업장에 들어가려면 역할을 골라야 합니다.")
        return self


class PresentMember(BaseModel):
    member_id: int
    name: str
    place: Place
    role: RoleId | None
    stacks: list[StackId]


# POST·GET /workshop/presence 응답: 지금 들어와 있는 팀원 (번호 순서대로)
class Presence(BaseModel):
    members: list[PresentMember]


# POST /workshop/leave 응답
class LeaveResult(BaseModel):
    ok: bool


# [추가 12/24] POST /workshop/messages 본문: 작업장 채팅 글 (앞뒤 공백은 지움. 길이 한도는 workshop_messages 표의 check와 같음)
class ChatRequest(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class ChatMessage(BaseModel):
    id: int
    member_id: int
    name: str
    text: str
    created_at: datetime


# [추가 12/24] GET·POST /workshop/messages 응답: 최근 글 (오래된 것부터). 화면 타입은 frontend/components/workshop-chat.tsx
class ChatMessages(BaseModel):
    messages: list[ChatMessage]
