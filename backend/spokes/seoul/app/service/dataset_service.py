# [추가 12/17] 서울 자료 받기 = 피처 업로드 파일이 CCTV·범죄·인구 원본이면 모델이 읽는 모양으로 바꿔 seoul/data에 저장한다
#   범죄: 열린데이터광장 "5대 범죄 발생현황" 통계표(머리글 4줄, 가로형) → crime.csv (세로형: 년도, 시군구, 범죄, 발생건수, 체포수)
#   인구: 열린데이터광장 "등록인구" 통계표(머리글 3줄, 연간) → population.csv (머리글 한 줄)
#   CCTV: "자치구 CCTV 설치현황" 엑셀(.xlsx) → cctv.xlsx (그대로)
# 바꾸기 전에 각 모델의 extract()로 읽어 보아 기준 연도 자료가 있는지 확인하고, 통과할 때만 기존 파일을 바꾼다
# pandas와 모델은 함수 안에서 불러온다: 피처 서비스가 이 파일을 불러와도 import main이 가볍게 유지된다
import csv
import os
import re
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"
SAVED_NAMES = {"cctv": "cctv.xlsx", "crime": "crime.csv", "population": "population.csv"}
LABELS = {"cctv": "CCTV", "crime": "범죄", "population": "인구"}
CRIMES = ["살인", "강도", "강간·강제추행", "절도", "폭력"]  # crime.csv 안의 순서
CRIME_HEADER = ["년도", "시군구", "범죄", "발생건수", "체포수"]
# 인구 통계표 (머리글 2행, 머리글 3행) → population.csv 열 이름. 이 순서로 쓴다
POPULATION_COLUMNS = {
    ("세대 (세대)", "소계"): "세대수",
    ("계 (명)", "소계"): "인구수",
    ("계 (명)", "남자"): "인구수_남자",
    ("계 (명)", "여자"): "인구수_여자",
    ("한국인 (명)", "소계"): "한국인",
    ("한국인 (명)", "남자"): "한국인_남자",
    ("한국인 (명)", "여자"): "한국인_여자",
    ("등록외국인 (명)", "소계"): "등록외국인",
    ("등록외국인 (명)", "남자"): "등록외국인_남자",
    ("등록외국인 (명)", "여자"): "등록외국인_여자",
    ("세대당인구 (명)", "소계"): "세대당인구",
    ("65세이상고령자 (명)", "소계"): "65세이상고령자",
}


class DatasetError(ValueError):
    # 서울 자료로 보이지만 저장하지 않은 이유. 화면에 그대로 보여 줄 한글 문구다
    pass


def cell_text(value: object) -> str:
    # 칸 하나를 문자열로: 빈 칸은 "", 2885.0처럼 소수점 아래가 0인 실수는 "2885"
    if value is None or (isinstance(value, float) and value != value):
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def read_grid(path: Path) -> list[list[str]]:
    # 머리글을 짐작하지 않고 파일 그대로 읽는다 (엑셀은 첫 번째 시트, CSV는 UTF-8 다음 CP949)
    import pandas as pd

    if path.suffix.lower() == ".csv":
        try:
            table = pd.read_csv(path, header=None, dtype=str, keep_default_na=False, encoding="utf-8-sig")
        except UnicodeDecodeError:
            table = pd.read_csv(path, header=None, dtype=str, keep_default_na=False, encoding="cp949")
    else:
        table = pd.read_excel(path, header=None, engine="calamine")
    return [[cell_text(value) for value in row] for row in table.itertuples(index=False)]


def detect(grid: list[list[str]]) -> str | None:
    # 첫 칸과 머리글 글자로 어떤 자료인지 알아본다. 모르는 파일이면 None
    if len(grid) < 5 or len(grid[0]) < 3:
        return None
    if grid[0][0].startswith("자치구별") and "살인" in grid[2] and set(grid[3][2:]) <= {"발생", "검거"}:
        return "crime"
    if grid[0][0].startswith("동별") and "계 (명)" in grid[1]:
        return "population"
    for row in grid[:5]:
        if "구분" in row and any(re.fullmatch(r"\d{4}년", cell) for cell in row):
            return "cctv"
    return None


def crime_rows(grid: list[list[str]]) -> list[list[str]]:
    # 머리글 4줄: 0행 연도, 2행 범죄(소계 포함), 3행 발생/검거. 4행은 서울 합계, 5행부터 자치구
    if grid[4][:2] != ["합계", "소계"]:
        raise DatasetError("5행이 서울 합계(합계·소계)가 아닙니다")
    column_of = {(grid[0][col], grid[2][col], grid[3][col]): col for col in range(2, len(grid[0]))}
    districts = grid[5:]
    rows = []
    for year in sorted({key[0] for key in column_of}):
        cells = [(crime, kind, column_of.get((year, crime, kind))) for crime in CRIMES for kind in ("발생", "검거")]
        if any(col is None for _, _, col in cells):
            raise DatasetError(f"{year}년에 5대 범죄의 발생·검거 열이 다 있지 않습니다")
        # 구별 값이 모두 "-"인 해(2013년까지는 서울 합계만 있음)는 뺀다
        if all(row[col] == "-" for row in districts for _, _, col in cells):
            continue
        for row in districts:
            for crime in CRIMES:
                values = [row[column_of[(year, crime, kind)]] for kind in ("발생", "검거")]
                if any(value != "-" and not value.isdigit() for value in values):
                    raise DatasetError(f"숫자도 '-'도 아닌 값이 있습니다: {year}년 {row[1]} {crime} {values}")
                # 원본의 "-"(해당 없음)는 빈칸으로 둔다. 0으로 채우는 것은 CrimeModel이 한다
                rows.append([year, row[1], crime, *["" if value == "-" else value for value in values]])
    return rows


def population_rows(grid: list[list[str]]) -> list[list[str]]:
    # 머리글 3줄: 0행 기간, 1행 항목, 2행 소계/남자/여자. 3행은 서울 합계, 4행부터 자치구 (첫 열은 쓰지 않는다)
    if grid[3][1] != "소계":
        raise DatasetError("4행이 서울 합계(소계)가 아닙니다")
    periods = list(dict.fromkeys(grid[0][2:]))
    quarterly = [period for period in periods if not period.isdigit()]
    if quarterly:
        raise DatasetError(f"연간(년) 자료로 받아 주세요. 분기 자료입니다: {quarterly}")
    rows = []
    for period in periods:
        column_of = {(grid[1][col], grid[2][col]): col for col in range(2, len(grid[0])) if grid[0][col] == period}
        missing = [name for key, name in POPULATION_COLUMNS.items() if key not in column_of]
        if missing:
            raise DatasetError(f"{period}년에 없는 항목이 있습니다: {missing}")
        for row in grid[4:]:
            rows.append([period, row[1], *[row[column_of[key]] for key in POPULATION_COLUMNS]])
    return rows


class DatasetService:
    def __init__(self):
        pass

    # path = 피처 업로드로 저장된 파일. 서울 자료가 아니면 None, 저장했으면 {dataset, saved_as}
    # 서울 자료로 보이지만 바꾸지 못하면 DatasetError(화면용 문구). 기존 seoul/data 파일은 그대로 둔다
    def save_upload(self, path: Path) -> dict | None:
        try:
            grid = read_grid(path)
        except Exception:  # 읽지 못하는 파일은 서울 자료가 아닌 것으로 본다 (미리보기 오류로 따로 안내된다)
            return None
        dataset = detect(grid)
        if dataset is None:
            return None

        label = LABELS[dataset]
        target = DATA_DIR / SAVED_NAMES[dataset]
        staging = DATA_DIR / f"uploading_{target.name}"  # 확장자를 유지해야 엑셀 엔진이 읽는다
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        try:
            self.write_staging(dataset, path, grid, staging)
            self.check_with_model(dataset, staging)
            os.replace(staging, target)  # 확인을 통과했을 때만 기존 파일을 바꾼다
        except (DatasetError, ValueError, KeyError) as error:
            staging.unlink(missing_ok=True)
            raise DatasetError(f"{label} 자료로 보이지만 저장하지 않았어요: {error}") from error
        except Exception:
            staging.unlink(missing_ok=True)
            raise
        return {"dataset": dataset, "saved_as": target.name}

    def write_staging(self, dataset: str, path: Path, grid: list[list[str]], staging: Path) -> None:
        if dataset == "cctv":
            if path.suffix.lower() != ".xlsx":
                raise DatasetError("CCTV는 엑셀(.xlsx) 파일로 올려 주세요")
            staging.write_bytes(path.read_bytes())
            return
        header, rows = (CRIME_HEADER, crime_rows(grid)) if dataset == "crime" else (["년도", "시군구", *POPULATION_COLUMNS.values()], population_rows(grid))
        with open(staging, "w", encoding="utf-8-sig", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(header)
            writer.writerows(rows)

    def check_with_model(self, dataset: str, staging: Path) -> None:
        # 모델이 실제로 읽는 방식 그대로 읽어 본다: 기준 연도(CCTV·인구 2025, 범죄 2021)와 25개 구가 있어야 통과
        from spokes.seoul.domain.model.cctv_model import CctvModel
        from spokes.seoul.domain.model.crime_model import CrimeModel
        from spokes.seoul.domain.model.population_model import PopulationModel

        model = {"cctv": CctvModel, "crime": CrimeModel, "population": PopulationModel}[dataset]
        model(path=staging).extract()
