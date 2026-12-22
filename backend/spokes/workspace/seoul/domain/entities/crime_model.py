# [추가 12/17] 범죄 모델 = crime.csv에서 자치구별 2021년 5대 범죄 발생·검거 합계를 뽑는 곳
# [수정 12/17] 교수님 방식(사용자 결정): 모델의 extract()가 pandas DataFrame(district, crime_count, arrest_count)을 돌려준다. 서비스는 빈 자리
# [수정 12/22] 파일을 직접 열지 않고 원본 표(DataFrame)를 받는다. 읽는 일은 adapter/outbound/repositories/seoul_file_repository.py
import pandas as pd

YEAR = 2021  # 교수님 실습 기준 연도
CRIMES = {"살인", "강도", "강간·강제추행", "절도", "폭력"}
DISTRICT_COUNT = 25  # 서울 자치구 수


class CrimeModel:
    def __init__(self, table: pd.DataFrame):
        self.table = table

    # 원본 표는 바꾸지 않는다. 형식이 예상과 다르면 값을 지어내지 않고 ValueError로 멈춘다
    def extract(self) -> pd.DataFrame:
        frame = self.table
        frame = frame[frame["년도"] == YEAR]

        if (
            frame["시군구"].nunique() != DISTRICT_COUNT
            or len(frame) != DISTRICT_COUNT * len(CRIMES)
            or set(frame["범죄"]) != CRIMES
            or frame.duplicated(["시군구", "범죄"]).any()
        ):
            raise ValueError(f"{YEAR}년 자료가 {DISTRICT_COUNT}개 구 × 5대 범죄가 아닙니다: {len(frame)}줄")

        # 빈칸은 원본 통계표의 "-"(해당 없음 = 0건)다. 원본 엑셀에서 "-"를 0으로 놓으면
        # 2014~2025년의 "구별 소계 = 5대 범죄 합", "서울 합계 = 25개 구 합"이 모두 맞는 것을 확인했다(12/17, 744개)
        frame = frame.fillna({"발생건수": 0, "체포수": 0})
        # 5대 범죄의 발생·검거를 구별로 더한다. sort=False: 파일 순서(종로구 → 강동구) 유지
        frame = frame.groupby("시군구", as_index=False, sort=False)[["발생건수", "체포수"]].sum()
        frame = frame.rename(columns={"시군구": "district", "발생건수": "crime_count", "체포수": "arrest_count"})
        # 검거가 발생보다 많은 구가 있다(예: 2021 종로구 2,712건 발생, 2,755건 검거). 원본 그대로다
        return frame.astype({"crime_count": int, "arrest_count": int})
