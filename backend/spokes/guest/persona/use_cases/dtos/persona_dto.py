# [추가 12/21] 페르소나 관리(화면 frontend/components/persona-manager.tsx) 요청·응답 모양. 프론트 타입과 필드명 일치
# [수정 12/22] model/persona_model.py에서 옮김. 인터랙터와 라우터가 같이 써서 schema가 아니라 dtos에 둔다
# Supabase personas 표의 칸 이름을 그대로 쓴다. created_at은 정렬에만 쓰고 내보내지 않는다
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ID_PATTERN = r"^[0-9a-fA-F-]{36}$"  # 페르소나 번호(UUID) 모양. 다른 값으로 Supabase 조건을 만들지 못하게 막는다

PersonaServiceName = Literal["saju", "tarot", "compatibility"]  # 맡을 페이지: 사주·타로·궁합 (표의 check와 같음)


class Persona(BaseModel):
    id: str
    name: str
    service: PersonaServiceName
    tone: str  # 말투
    introduction: str  # 손님에게 보여 줄 소개
    is_public: bool  # 손님에게 공개 여부


class PersonaList(BaseModel):
    personas: list[Persona]  # 만든 순서대로


# [추가 12/21] 손님 페이지(사주 등)에 보여 줄 공개 페르소나. 관리용 칸(공개 여부·맡을 페이지)은 빼고 보여 줄 것만
class PublicPersona(BaseModel):
    id: str
    name: str
    tone: str
    introduction: str


class PublicPersonaList(BaseModel):
    personas: list[PublicPersona]  # 만든 순서대로


# POST /personas(추가)·POST /personas/{persona_id}(수정) 본문. 앞뒤 공백을 지운 뒤 글자 수를 본다 (한도는 Supabase 표의 check와 같음)
class PersonaRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=30)
    service: PersonaServiceName
    tone: str = Field(default="", max_length=50)
    introduction: str = Field(default="", max_length=300)
    is_public: bool = False
