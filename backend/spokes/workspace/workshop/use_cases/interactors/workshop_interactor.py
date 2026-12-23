# [추가 12/23] workshop 인터랙터 = 입력 포트의 약속을 실제로 하는 곳
# 저장소는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
from datetime import UTC, datetime, timedelta

from ..dtos.workshop_dto import Presence, PresenceRequest, PresentMember, WorkshopMembership
from ..ports.input_port import InputPort, NotWorkshopMemberError
from ..ports.repository_port import RepositoryPort

# 이만큼 소식이 없으면 나간 것으로 본다. 화면은 10초마다 알리지만, 가려진 탭은 브라우저가 1분에 한 번만 깨워 주므로 그보다 길게 둔다
# (탭을 닫거나 다른 페이지로 가면 화면이 leave를 보내 바로 사라진다. 이 시간은 컴퓨터가 꺼지거나 인터넷이 끊긴 경우용)
PRESENT_FOR = timedelta(seconds=75)


class WorkshopInteractor(InputPort):

    def __init__(self, repository: RepositoryPort):
        self.repository = repository

    async def find_me(self, token: str, email: str) -> WorkshopMembership:
        member = await self.repository.read_member(token, email.lower())  # 연결 표에는 소문자로 저장돼 있다
        return WorkshopMembership(member_id=member["user_id"] if member else None)

    async def enter(self, token: str, email: str, request: PresenceRequest) -> Presence:
        member = await self._require_member(token, email)
        await self.repository.save_presence(token, {
            **member, "place": request.place, "stack": request.stack, "last_seen_at": datetime.now(UTC).isoformat(),
        })
        return await self.list_present(token)

    async def leave(self, token: str, email: str) -> None:
        member = await self._require_member(token, email)
        await self.repository.delete_presence(token, member["user_id"])

    async def list_present(self, token: str) -> Presence:
        rows = await self.repository.read_present(token, datetime.now(UTC) - PRESENT_FOR)
        return Presence(members=[
            PresentMember(member_id=row["user_id"], name=row["name"], place=row["place"], stack=row["stack"]) for row in rows
        ])

    async def _require_member(self, token: str, email: str) -> dict:
        member = await self.repository.read_member(token, email.lower())
        if member is None:
            raise NotWorkshopMemberError()
        return member
