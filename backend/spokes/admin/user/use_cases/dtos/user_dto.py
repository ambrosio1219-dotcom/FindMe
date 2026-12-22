# [추가 12/22] 주소록(화면 frontend/components/address-book.tsx) 응답 모양. 프론트 타입과 필드명 일치
# Supabase users 표(팀원 계정)의 칸 이름을 그대로 쓴다. password_hash는 읽지도 내보내지도 않는다
from pydantic import BaseModel


class AddressBookUser(BaseModel):
    id: int
    name: str
    email: str
    team: str
    role: str


class AddressBook(BaseModel):
    users: list[AddressBookUser]  # 번호 순서대로
