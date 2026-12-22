# [추가 12/22] user 입력 포트 = 바깥(라우터·에이전트)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors/user_interactor.py에 있다
from abc import ABC, abstractmethod

from ..dtos.user_dto import AddressBook


class InputPort(ABC):

    # 관리자 주소록: users 표에 등록된 회원 전체
    @abstractmethod
    async def list_users(self, token: str) -> AddressBook:
        ...
