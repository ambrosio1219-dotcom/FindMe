# [추가 12/17] 인구 모델 = population.csv에서 자치구별 2025년 등록인구를 뽑는 곳
# [수정 12/17] 교수님 방식(사용자 결정): 모델의 extract()가 pandas DataFrame(district, population)을 돌려준다. 서비스는 빈 자리
from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "population.csv"  # 머리글 한 줄, 자치구당 한 줄, 서울 합계 행 없음, 연간
YEAR = 2025  # CCTV(2025년)와 같은 해
DISTRICT_COUNT = 25  # 서울 자치구 수


class PopulationModel:
    def __init__(self, path: Path = DATA_PATH):
        self.path = path

    # 원본 파일은 바꾸지 않는다. 형식이 예상과 다르면 값을 지어내지 않고 ValueError로 멈춘다
    def extract(self) -> pd.DataFrame:
        table = pd.read_csv(self.path, encoding="utf-8-sig")
        frame = table[table["년도"] == YEAR]

        if len(frame) != DISTRICT_COUNT or frame["시군구"].duplicated().any():
            years = sorted(table["년도"].unique().tolist())
            raise ValueError(f"{YEAR}년 자료가 {DISTRICT_COUNT}개 구가 아니거나 중복됩니다: {len(frame)}개 (파일에 있는 년도: {years})")

        # 인구수 = 등록인구(한국인 + 등록외국인)
        frame = frame[["시군구", "인구수"]].rename(columns={"시군구": "district", "인구수": "population"})
        frame = frame.astype({"population": int})
        if (frame["population"] < 0).any():
            raise ValueError("인구수에 음수가 있습니다")
        return frame.reset_index(drop=True)
