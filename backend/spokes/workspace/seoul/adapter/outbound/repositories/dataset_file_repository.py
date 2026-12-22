# [추가 12/22] 서울 자료 받기 저장소(출력 어댑터) = 출력 포트 DatasetRepositoryPort의 약속을 data 폴더의 파일로 지키는 곳
# 옛 dataset_service.py에서 파일을 읽고 쓰던 부분을 옮긴 것
import csv
import os
from pathlib import Path
from typing import TYPE_CHECKING

from ....use_cases.ports.repository_port import DatasetRepositoryPort
from .seoul_file_repository import DATA_DIR, FILE_NAMES, read_source_table

if TYPE_CHECKING:
    import pandas as pd


def cell_text(value: object) -> str:
    # 칸 하나를 문자열로: 빈 칸은 "", 2885.0처럼 소수점 아래가 0인 실수는 "2885"
    if value is None or (isinstance(value, float) and value != value):
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


class DatasetFileRepository(DatasetRepositoryPort):

    def __init__(self, data_dir: Path = DATA_DIR):
        self.data_dir = data_dir  # 시험할 때 다른 폴더로 바꿀 수 있게 받아 둔다

    # 엑셀은 첫 번째 시트, CSV는 UTF-8 다음 CP949. pandas는 업로드 때 불러온다(import main을 가볍게 유지)
    def read_grid(self, path: Path) -> list[list[str]]:
        import pandas as pd

        if path.suffix.lower() == ".csv":
            try:
                table = pd.read_csv(path, header=None, dtype=str, keep_default_na=False, encoding="utf-8-sig")
            except UnicodeDecodeError:
                table = pd.read_csv(path, header=None, dtype=str, keep_default_na=False, encoding="cp949")
        else:
            table = pd.read_excel(path, header=None, engine="calamine")
        return [[cell_text(value) for value in row] for row in table.itertuples(index=False)]

    # 임시 파일 이름. 확장자를 유지해야 엑셀 엔진이 읽는다
    def staging_path(self, dataset: str) -> Path:
        return self.data_dir / f"uploading_{FILE_NAMES[dataset]}"

    def stage_file(self, dataset: str, path: Path) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.staging_path(dataset).write_bytes(path.read_bytes())

    def stage_rows(self, dataset: str, header: list[str], rows: list[list[str]]) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        with open(self.staging_path(dataset), "w", encoding="utf-8-sig", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(header)
            writer.writerows(rows)

    def read_staged(self, dataset: str) -> "pd.DataFrame":
        return read_source_table(dataset, self.staging_path(dataset))

    def commit(self, dataset: str) -> str:
        os.replace(self.staging_path(dataset), self.data_dir / FILE_NAMES[dataset])
        return FILE_NAMES[dataset]

    def discard(self, dataset: str) -> None:
        self.staging_path(dataset).unlink(missing_ok=True)
