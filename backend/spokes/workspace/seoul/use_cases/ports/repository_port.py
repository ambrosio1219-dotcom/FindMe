# [추가 12/22] 서울 저장소 포트 모음 = 유스케이스가 데이터를 읽고 써 달라고 부탁할 때 쓰는 약속(인터페이스)
from abc import ABC, abstractmethod
from pathlib import Path
from typing import TYPE_CHECKING

from ...domain.entities.seoul_model import SeoulModel

if TYPE_CHECKING:
    import pandas as pd  # 타입 표시에만 쓴다 (import main을 가볍게 유지)


# [추가 12/22] 서울 출력 포트 = 유스케이스가 바깥에 "서울 자료를 줘"라고 부탁할 때 쓰는 약속(인터페이스)
# 어디서(엑셀·CSV·JSON 파일, DB) 어떻게 읽는지는 모른다. 실제 코드는 adapter/outbound/repositories/seoul_file_repository.py




class SeoulRepositoryPort(ABC):

    # 원본 표 그대로 (dataset = "cctv" · "crime" · "population"). 연도 고르기·검사는 domain의 모델이 한다
    @abstractmethod
    def read_table(self, dataset: str) -> "pd.DataFrame":
        ...

    # 병합 자료 25개 구 (자치구 하나 = SeoulModel 하나)
    @abstractmethod
    def read_districts(self) -> list[SeoulModel]:
        ...

    # 구 이름 → 경계 바깥 고리의 [경도, 위도] 좌표 목록
    @abstractmethod
    def read_boundaries(self) -> dict[str, list[list[float]]]:
        ...

    # 경찰서 위치 표를 저장하고 저장한 곳을 돌려준다 (있으면 덮어씀)
    @abstractmethod
    def save_police(self, header: list[str], rows: list[list[str]]) -> Path:
        ...



# [추가 12/22] 서울 자료 받기 출력 포트 = 업로드한 파일을 읽고, 임시 저장 → 확인 → 바꾸기를 부탁할 때 쓰는 약속(인터페이스)
# 확인을 통과했을 때만 기존 자료를 바꾸려고 임시 저장(stage)과 바꾸기(commit)를 나눈다



class DatasetRepositoryPort(ABC):

    # 업로드한 파일을 머리글 짐작 없이 칸마다 문자열로 읽는다 (빈 칸은 "")
    @abstractmethod
    def read_grid(self, path: Path) -> list[list[str]]:
        ...

    # 파일을 그대로 임시 저장
    @abstractmethod
    def stage_file(self, dataset: str, path: Path) -> None:
        ...

    # 바꾼 표(머리글 + 줄)를 임시 저장
    @abstractmethod
    def stage_rows(self, dataset: str, header: list[str], rows: list[list[str]]) -> None:
        ...

    # 임시 저장한 자료를 실제 자료와 같은 방식으로 읽는다
    @abstractmethod
    def read_staged(self, dataset: str) -> "pd.DataFrame":
        ...

    # 임시 저장한 자료로 기존 자료를 바꾸고, 저장한 이름을 돌려준다
    @abstractmethod
    def commit(self, dataset: str) -> str:
        ...

    # 임시 저장한 자료를 버린다 (없으면 아무것도 안 함)
    @abstractmethod
    def discard(self, dataset: str) -> None:
        ...

