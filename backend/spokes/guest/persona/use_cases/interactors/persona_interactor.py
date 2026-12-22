# [추가 12/22] persona 인터랙터 = 입력 포트의 약속을 실제로 하는 곳 (옛 service/persona_service.py의 PersonaService)
# 저장소가 준 줄에서 응답 모델에 있는 칸만 고른다. 저장소는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
from ..dtos.persona_dto import (
    Persona,
    PersonaList,
    PersonaRequest,
    PersonaServiceName,
    PublicPersona,
    PublicPersonaList,
)
from ..ports.input_port import InputPort
from ..ports.repository_port import PersonaNotFoundError, RepositoryPort


class PersonaInteractor(InputPort):

    def __init__(self, repository: RepositoryPort):
        self.repository = repository

    async def list_personas(self, token: str) -> PersonaList:
        rows = await self.repository.read_personas(token)
        return PersonaList(personas=[Persona(**row) for row in rows])

    # [추가 12/21] 손님 페이지(사주 등)용: 그 페이지를 맡은 공개 페르소나
    async def list_public_personas(self, service: PersonaServiceName) -> PublicPersonaList:
        rows = await self.repository.read_public_personas(service)
        return PublicPersonaList(personas=[PublicPersona(**row) for row in rows])

    async def create_persona(self, token: str, request: PersonaRequest) -> Persona:
        rows = await self.repository.insert_persona(token, request.model_dump())
        return Persona(**rows[0])

    async def update_persona(self, token: str, persona_id: str, request: PersonaRequest) -> Persona:
        rows = await self.repository.update_persona(token, persona_id, request.model_dump())
        if not rows:
            raise PersonaNotFoundError(persona_id)  # 없는 번호
        return Persona(**rows[0])
