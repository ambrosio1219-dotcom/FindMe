# [추가 12/22] 경찰서 위치 구현(인터랙터) = 입력 포트 PoliceStationUseCase가 약속한 일을 하는 곳 (03 Geocoding, 교수님 03단계, 선택 실습)
# 옛 gmap_service.py(GMAPService)에서 구글 호출은 GeocodingPort로, 파일 저장은 SeoulRepositoryPort로, 터미널 표 출력은 adapter/inbound/cli로 나눴다
from pathlib import Path
from typing import TYPE_CHECKING

from ..ports.input_port import PoliceStationUseCase
from ..ports.output_port import GeocodingPort
from ..ports.repository_port import SeoulRepositoryPort

if TYPE_CHECKING:
    import pandas as pd


class PoliceStationInteractor(PoliceStationUseCase):

    # [수정 12/17] 교수님 저장소(police_station.csv)처럼 구마다 1곳, 25개: 구 이름 경찰서, 중구는 중부경찰서
    # 서울경찰청 31개 중 같은 구의 두 번째 경찰서(남대문·혜화·종암·서부·방배·수서)는 빼서 구 이름으로 합칠 때 줄이 늘지 않게 한다
    POLICE_STATIONS = (
        "서울중부경찰서", "서울종로경찰서", "서울서대문경찰서", "서울용산경찰서", "서울성북경찰서",
        "서울동대문경찰서", "서울마포경찰서", "서울영등포경찰서", "서울성동경찰서", "서울동작경찰서",
        "서울광진경찰서", "서울강북경찰서", "서울금천경찰서", "서울중랑경찰서", "서울강남경찰서",
        "서울관악경찰서", "서울강서경찰서", "서울강동경찰서", "서울구로경찰서", "서울서초경찰서",
        "서울양천경찰서", "서울송파경찰서", "서울노원경찰서", "서울은평경찰서", "서울도봉경찰서",
    )
    COLUMNS = ["police_station", "address", "latitude", "longitude", "district"]
    # [추가 12/17] 터미널 표와 police_station.csv는 같은 머리글·같은 값을 쓴다 (crime.csv·population.csv처럼 한글 머리글)
    TABLE_HEADERS = ["구", "경찰서", "위도", "경도", "주소"]

    def __init__(self, geocoder: GeocodingPort, repository: SeoulRepositoryPort):
        self.geocoder = geocoder
        self.repository = repository

    def extract_police(self) -> "pd.DataFrame":
        # 경찰서 위치 좌표 추출: 25개 경찰서(구마다 1곳)마다 위치를 한 번씩 조회해 DataFrame으로 돌려준다 (예: 서울종로경찰서 → 종로구)
        # 하나라도 실패하면 그 경찰서 이름과 이유로 멈춘다
        import pandas as pd

        self.geocoder.check_ready()
        rows = [self.geocoder.geocode(name) for name in self.POLICE_STATIONS]
        return pd.DataFrame(rows, columns=self.COLUMNS)

    def table_rows(self, rows: list[dict]) -> list[list[str]]:
        # 구·경찰서 가나다순, 주소는 앞의 "대한민국 서울특별시"를 뗀다
        # 좌표는 구글 정밀도(소수 7자리)로 반올림한다: 37.64200599999999 → 37.642006 (extract_police의 DataFrame 값은 그대로)
        return [
            [row["district"], row["police_station"], str(round(row["latitude"], 7)), str(round(row["longitude"], 7)),
             row["address"].removeprefix("대한민국 ").removeprefix("서울특별시 ")]
            for row in sorted(rows, key=lambda row: (row["district"], row["police_station"]))
        ]

    def save_police(self, rows: list[dict]) -> Path:
        return self.repository.save_police(self.TABLE_HEADERS, self.table_rows(rows))
