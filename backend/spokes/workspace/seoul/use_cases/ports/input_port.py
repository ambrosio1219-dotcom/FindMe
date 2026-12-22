# [추가 12/22] 서울 입력 포트 모음 = 바깥(라우터·피처 업로드·터미널 명령)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors에 있다
from abc import ABC, abstractmethod
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import pandas as pd  # 타입 표시에만 쓴다 (import main을 가볍게 유지)


# [추가 12/22] 지표 입력 포트 = 바깥(라우터)이 "자치구별 지표를 줘"라고 부를 때 쓰는 약속(인터페이스)


class IndicatorUseCase(ABC):

    # 기준 연도, 가중치, 25개 구 지표(순위 순). 모양은 schema/indicator_schema.py의 IndicatorResult
    @abstractmethod
    def read_indicators(self) -> dict:
        ...



# [추가 12/22] 지도 입력 포트 = 바깥(라우터)이 "지도에 그릴 구별 자료를 줘"라고 부를 때 쓰는 약속(인터페이스)


class MapUseCase(ABC):

    # 25개 구의 현황과 경계. 한 줄의 모양은 schema/map_schema.py의 DistrictMap
    @abstractmethod
    def district_maps(self) -> list[dict]:
        ...



# [추가 12/22] 배분 입력 포트 = 바깥(라우터)이 "신규 CCTV를 25개 구에 나눠 줘"라고 부를 때 쓰는 약속(인터페이스)


class AllocationUseCase(ABC):

    # 배분안과 예상 검거율, 검증 결과. 모양은 schema/allocation_schema.py의 AllocationResult
    # 화면에서 고칠 수 있는 조건 오류면 AllocationConditionError
    @abstractmethod
    def allocate(self, year: int, total: int, minimum: int, maximum: int, strategy: str, objective: str) -> dict:
        ...



# [추가 12/22] 서울 자료 받기 입력 포트 = 바깥(피처 업로드)이 "이 파일이 서울 자료면 저장해 줘"라고 부를 때 쓰는 약속(인터페이스)


class DatasetUseCase(ABC):

    # 서울 자료가 아니면 None, 저장했으면 {"dataset", "saved_as"}
    # 서울 자료로 보이지만 바꾸지 못하면 DatasetError(화면용 문구). 기존 자료는 그대로 둔다
    @abstractmethod
    def save_upload(self, path: Path) -> dict | None:
        ...



# [추가 12/22] 경찰서 위치 입력 포트 = 바깥(터미널 명령)이 "경찰서 좌표를 찾아 저장해 줘"라고 부를 때 쓰는 약속(인터페이스)



class PoliceStationUseCase(ABC):

    # 25개 경찰서의 주소·좌표·자치구. 하나라도 실패하면 이유를 담은 ValueError
    @abstractmethod
    def extract_police(self) -> "pd.DataFrame":
        ...

    # 조회 결과 → 화면·파일에 보여 줄 표의 줄 (구, 경찰서, 위도, 경도, 주소)
    @abstractmethod
    def table_rows(self, rows: list[dict]) -> list[list[str]]:
        ...

    # 표와 같은 내용을 저장하고 저장한 곳을 돌려준다
    @abstractmethod
    def save_police(self, rows: list[dict]) -> Path:
        ...

