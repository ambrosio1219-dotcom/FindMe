# [추가 12/22] feature 저장소 포트 = 유스케이스가 업로드한 파일을 저장하고 읽어 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어디에(폴더·클라우드) 두는지는 모른다. 구현은 adapter/outbound/repositories/feature_repository.py에 있다
from abc import ABC, abstractmethod
from pathlib import Path


class RepositoryPort(ABC):

    # 같은 이름의 파일이 있으면 덮어쓰고, 저장한 위치를 돌려준다
    @abstractmethod
    def save_file(self, filename: str, content: bytes) -> Path:
        ...

    # 저장된 파일 목록 {"filename", "size", "uploaded_at"}, 최근 것부터
    @abstractmethod
    def list_files(self) -> list[dict]:
        ...

    # 저장된 파일의 미리보기 (FilePreview와 같은 키). 읽지 못하면 예외
    @abstractmethod
    def read_preview(self, filename: str) -> dict:
        ...
