# [추가 12/17] CCTV 모델 = cctv.xlsx에서 자치구별 2025년 CCTV 대수를 뽑는 곳
# [수정 12/17] 교수님 방식(사용자 결정): 모델의 extract()가 pandas DataFrame(district, cctv_count)을 돌려준다. 서비스는 빈 자리
# [수정 12/22] 파일을 직접 열지 않고 원본 표(DataFrame)를 받는다. 읽는 일은 adapter/outbound/repositories/seoul_file_repository.py
import pandas as pd

YEAR = 2025  # 사용자 결정 12/17
YEAR_COLUMN = f"{YEAR}년"
DISTRICT_COUNT = 25  # 서울 자치구 수


class CctvModel:
    def __init__(self, table: pd.DataFrame):
        self.table = table

    # 원본 표는 바꾸지 않는다. 형식이 예상과 다르면 값을 지어내지 않고 ValueError로 멈춘다
    def extract(self) -> pd.DataFrame:
        frame = self.table
        if YEAR_COLUMN not in frame.columns:
            raise ValueError(f"CCTV 자료에 {YEAR_COLUMN} 열이 없습니다: {list(frame.columns)}")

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
