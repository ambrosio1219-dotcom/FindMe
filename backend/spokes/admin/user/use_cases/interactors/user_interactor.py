# [추가 12/22] user 인터랙터 = 입력 포트의 약속을 실제로 하는 곳
# 저장소가 준 줄에서 응답 모델에 있는 칸만 고른다. 저장소는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
from ..dtos.user_dto import AddressBook, AddressBookUser
from ..ports.input_port import InputPort
from ..ports.repository_port import RepositoryPort


class UserInteractor(InputPort):

    def __init__(self, repository: RepositoryPort):
        self.repository = repository

    async def list_users(self, token: str) -> AddressBook:
        rows = await self.repository.read_users(token)
        return AddressBook(users=[AddressBookUser(**row) for row in rows])
