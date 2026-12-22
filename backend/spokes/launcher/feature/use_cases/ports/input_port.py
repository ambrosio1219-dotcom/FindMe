# [추가 12/22] feature 입력 포트 = 바깥(라우터)이 업로드 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors/feature_interactor.py에 있다
from abc import ABC, abstractmethod
from typing import Protocol


# 업로드한 파일 하나의 모양. FastAPI의 UploadFile이 이 모양과 맞아서 받은 파일을 그대로 넘기면 된다 (유스케이스는 FastAPI를 모른다)
class UploadedFile(Protocol):
    filename: str | None

    async def read(self) -> bytes:
        ...


class InputPort(ABC):

    # 파일을 저장하고 미리보기와 서울 자료 변환 결과까지 돌려준다 (UploadResult와 같은 키)
    @abstractmethod
    async def save_upload(self, file: UploadedFile) -> dict:
        ...

    # 저장된 파일 목록, 최근 것부터 (StoredFile과 같은 키)
    @abstractmethod
    def list_files(self) -> list[dict]:
        ...
