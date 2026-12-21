# [추가 12/17] 지표 모델 = 05 자치구별 지표 비교. 04 병합 결과(DistrictModel)에 비교 지표와 치안 수요 점수를 붙인다
# 교수님 방식(사용자 결정 12/17): extract()가 pandas DataFrame을 돌려준다. 공식은 교수님 실습 04·05단계 그대로다
# 기준 연도가 섞여 있다: CCTV·인구는 2025년, 범죄는 2021년 (사용자 결정 12/17)
import pandas as pd

from spokes.seoul.domain.model.district_model import DistrictModel

# 치안 수요 점수 가중치 (교수님이 정한 실습용 가정, 합 1.0)
WEIGHTS = {
    "crime_rate_score": 0.4,  # 인구 대비 발생률: 높을수록 수요가 크다
    "cctv_shortage_score": 0.3,  # CCTV 부족도: CCTV 밀도가 낮을수록 수요가 크다
    "population_score": 0.2,  # 인구수: 많을수록 수요가 크다
    "arrest_gap_score": 0.1,  # 검거율 보완 필요도: 검거율이 낮을수록 수요가 크다
}


def min_max(values: pd.Series) -> pd.Series:
    # 25개 구 중 최솟값을 0, 최댓값을 1로 맞춘다
    return (values - values.min()) / (values.max() - values.min())


class IndicatorModel:
    def __init__(self, district_model: DistrictModel | None = None):
        self.district_model = district_model or DistrictModel()

    # 결과 열: district, cctv_count, crime_count, arrest_count, population (04 병합 그대로)
    #   + cctv_per_1000, crime_per_10000, arrest_rate (비교 지표)
    #   + 점수 4개(0~1)와 need_score (치안 수요 점수, 0~1, 클수록 먼저 배분할 구)
    def extract(self) -> pd.DataFrame:
        frame = self.district_model.extract()

        frame["cctv_per_1000"] = frame["cctv_count"] / frame["population"] * 1_000  # CCTV 밀도: 인구 1천 명당 대수
        frame["crime_per_10000"] = frame["crime_count"] / frame["population"] * 10_000  # 범죄 발생률: 인구 1만 명당 건수
        # 전체 검거율(%): 발생이 0건이면 계산하지 않는다(빈 값). 100%를 넘어도 원래 값을 그대로 둔다
        frame["arrest_rate"] = (frame["arrest_count"] / frame["crime_count"] * 100).where(frame["crime_count"] > 0)

        frame["crime_rate_score"] = min_max(frame["crime_per_10000"])
        frame["cctv_shortage_score"] = 1 - min_max(frame["cctv_per_1000"])
        frame["population_score"] = min_max(frame["population"])
        frame["arrest_gap_score"] = 1 - min_max(frame["arrest_rate"])

        scores = frame[list(WEIGHTS)]
        if scores.isna().any().any():
            raise ValueError(f"점수를 계산할 수 없는 구가 있습니다(발생 0건 등): {frame.loc[scores.isna().any(axis=1), 'district'].tolist()}")
        frame["need_score"] = sum(frame[name] * weight for name, weight in WEIGHTS.items())
        return frame
