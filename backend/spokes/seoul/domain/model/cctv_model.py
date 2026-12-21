# [추가 12/17] CCTV 모델 = cctv.xlsx에서 자치구별 2025년 CCTV 대수를 뽑는 곳
# [수정 12/17] 교수님 방식(사용자 결정): 모델의 extract()가 pandas DataFrame(district, cctv_count)을 돌려준다. 서비스는 빈 자리
from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "cctv.xlsx"
HEADER_ROW = 2  # 0부터 센 머리글 행 (1행 제목, 2행 단위, 3행 머리글: 순번, 구분, 2015년 ~ 2026.6월)
YEAR = 2025  # 사용자 결정 12/17
YEAR_COLUMN = f"{YEAR}년"
DISTRICT_COUNT = 25  # 서울 자치구 수


class CctvModel:
    def __init__(self, path: Path = DATA_PATH):
        self.path = path

    # 원본 파일은 바꾸지 않는다. 형식이 예상과 다르면 값을 지어내지 않고 ValueError로 멈춘다
    def extract(self) -> pd.DataFrame:
        frame = pd.read_excel(self.path, header=HEADER_ROW, engine="calamine")
        if YEAR_COLUMN not in frame.columns:
            raise ValueError(f"{self.path.name}에 {YEAR_COLUMN} 열이 없습니다: {list(frame.columns)}")

        frame = frame[["구분", YEAR_COLUMN]].rename(columns={"구분": "district", YEAR_COLUMN: "cctv_count"})
        # 하단 참고 문구 행(구분이 비어 있음)과 서울 합계("계") 행을 뺀다. 구 이름의 앞뒤 공백은 지운다
        frame = frame[frame["district"].notna()]
        frame = frame.assign(district=frame["district"].astype(str).str.strip())
        frame = frame[frame["district"] != "계"]

        if len(frame) != DISTRICT_COUNT or frame["district"].duplicated().any():
            raise ValueError(f"자치구가 {DISTRICT_COUNT}개가 아니거나 중복됩니다: {len(frame)}개")
        # 엑셀은 빈 칸이 섞인 열의 정수를 실수(2885.0)로 읽는다. 빈 값이 있으면 astype(int)가 오류를 낸다
        frame = frame.astype({"cctv_count": int})
        if (frame["cctv_count"] < 0).any():
            raise ValueError("CCTV 대수에 음수가 있습니다")
        return frame.reset_index(drop=True)
