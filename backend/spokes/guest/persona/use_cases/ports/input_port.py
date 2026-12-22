# [추가 12/22] persona 입력 포트 = 바깥(라우터·에이전트)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors/persona_interactor.py에 있다
from abc import ABC, abstractmethod

from ..dtos.persona_dto import Persona, PersonaList, PersonaRequest, PersonaServiceName, PublicPersonaList


class InputPort(ABC):

    # 관리자용 전체 목록
    @abstractmethod
    async def list_personas(self, token: str) -> PersonaList:
        ...

    # 손님 페이지(사주 등)용 공개 목록
    @abstractmethod
    async def list_public_personas(self, service: PersonaServiceName) -> PublicPersonaList:
        ...

    @abstractmethod
    async def create_persona(self, token: str, request: PersonaRequest) -> Persona:
        ...

    # 없는 번호면 PersonaNotFoundError
    @abstractmethod
    async def update_persona(self, token: str, persona_id: str, request: PersonaRequest) -> Persona:
        ...
