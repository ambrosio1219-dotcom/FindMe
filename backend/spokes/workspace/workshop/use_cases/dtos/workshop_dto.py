# [추가 12/23] 라운지·작업장(화면 frontend/components/lounge.tsx, workshop.tsx) 요청·응답 모양. 프론트 타입(lib/presence-store.ts)과 필드명 일치
from typing import Literal, Self

from pydantic import BaseModel, model_validator

from ...domain.constants.workshop_stack import StackId

Place = Literal["lounge", "workshop"]


# GET /workshop/me
class WorkshopMembership(BaseModel):
    member_id: int | None  # users 표 번호 = 캐릭터 번호(frontend/components/lounge-members.ts). 팀원이 아니면 None


# POST /workshop/presence 본문: 지금 있는 곳과 고른 스택
class PresenceRequest(BaseModel):
    place: Place
    stack: StackId | None = None

    @model_validator(mode="after")
    def require_stack_in_workshop(self) -> Self:
        if self.place == "workshop" and self.stack is None:
            raise ValueError("작업장에 들어가려면 스택을 골라야 합니다.")
        return self


class PresentMember(BaseModel):
    member_id: int
    name: str
    place: Place
    stack: StackId | None


# POST·GET /workshop/presence 응답: 지금 들어와 있는 팀원 (번호 순서대로)
class Presence(BaseModel):
    members: list[PresentMember]


# POST /workshop/leave 응답
class LeaveResult(BaseModel):
    ok: bool
