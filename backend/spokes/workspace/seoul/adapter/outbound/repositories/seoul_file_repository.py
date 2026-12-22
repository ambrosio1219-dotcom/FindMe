# [추가 12/22] 서울 파일 저장소(출력 어댑터) = 출력 포트 SeoulRepositoryPort의 약속을 data 폴더의 파일로 지키는 곳
# 파일 위치와 읽는 방법(엑셀 머리글 행, 인코딩)은 여기서만 안다. 옛 CctvModel·CrimeModel·PopulationModel·AnalysisService·MapService가
#   직접 파일을 열던 부분을 모았다
import csv
import json
from pathlib import Path
from typing import TYPE_CHECKING

from ....domain.entities.seoul_model import SeoulModel
from ....use_cases.ports.repository_port import SeoulRepositoryPort

if TYPE_CHECKING:
    import pandas as pd

# backend/spokes/workspace/seoul/data (parents[0] = repository, [1] = outbound, [2] = adapter, [3] = seoul)
DATA_DIR = Path(__file__).resolve().parents[3] / "data"
FILE_NAMES = {"cctv": "cctv.xlsx", "crime": "crime.csv", "population": "population.csv"}
CCTV_HEADER_ROW = 2  # 0부터 센 머리글 행 (1행 제목, 2행 단위, 3행 머리글: 순번, 구분, 2015년 ~ 2026.6월)


# 원본 표 하나를 읽는다. 업로드 확인(DatasetFileRepository)도 같은 방식으로 읽으려고 함수로 둔다
# pandas는 요청 때 불러온다(import main을 가볍게 유지)
def read_source_table(dataset: str, path: Path) -> "pd.DataFrame":
    import pandas as pd

    if dataset == "cctv":
        return pd.read_excel(path, header=CCTV_HEADER_ROW, engine="calamine")
    return pd.read_csv(path, encoding="utf-8-sig")


class SeoulFileRepository(SeoulRepositoryPort):

    def __init__(self, data_dir: Path = DATA_DIR):
        self.data_dir = data_dir  # 시험할 때 다른 폴더를 넘길 수 있게 받아 둔다

    def read_table(self, dataset: str) -> "pd.DataFrame":
        return read_source_table(dataset, self.data_dir / FILE_NAMES[dataset])

    # _merge.csv 한 줄 = SeoulModel 하나. 열 이름은 교수님 파일 그대로(district, cctv_count, 범죄, 검거, population, lat, lng)
    def read_districts(self) -> list[SeoulModel]:
        with (self.data_dir / "derived_data" / "_merge.csv").open(encoding="utf-8-sig", newline="") as file:
            return [
                SeoulModel(
                    district=row["district"],
                    cctv_count=int(row["cctv_count"]),
                    crime_count=int(row["범죄"]),
                    arrest_count=int(row["검거"]),
                    population=int(row["population"]),
                    lat=float(row["lat"]),
                    lng=float(row["lng"]),
                )
                for row in csv.DictReader(file)
            ]

    def read_boundaries(self) -> dict[str, list[list[float]]]:
        geo = json.loads((self.data_dir / "geo_data" / "seoul.json").read_text(encoding="utf-8"))
        return {feature["properties"]["name"]: feature["geometry"]["coordinates"][0] for feature in geo["features"]}

    # 다른 자료처럼 utf-8-sig로 저장한다
    def save_police(self, header: list[str], rows: list[list[str]]) -> Path:
        path = self.data_dir / "police_station.csv"
        with open(path, "w", encoding="utf-8-sig", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(header)
            writer.writerows(rows)
        return path
