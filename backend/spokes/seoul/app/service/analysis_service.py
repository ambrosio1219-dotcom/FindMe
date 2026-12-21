# [추가 12/18] 분석 서비스: 배분에 쓸 25개 구 자료(_merge.csv → SeoulModel)와 배분 기준 효과(gain)를 준비한다
import csv
from collections.abc import Callable
from pathlib import Path
from typing import TYPE_CHECKING

from ...domain.builder.allocation_builder import AllocationConditionError
from ...domain.model.seoul_model import SeoulModel

if TYPE_CHECKING:
    import pandas as pd

MERGE_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "derived_data" / "_merge.csv"

# A·B 배분 기준의 구별 점수 → IndicatorModel 열 (linear_regression은 열이 아니라 regression_scores로 계산한다)
SCORE_COLUMNS = {
    "arrest_gap": "arrest_gap_score",  # A 검거율 보완 필요도 = 1 - min-max(검거율). 검거율이 가장 낮은 구가 1
}


class AnalysisService:

    def __init__(self):
        pass

    # _merge.csv 한 줄 = SeoulModel 하나. 열 이름은 교수님 파일 그대로(district, cctv_count, 범죄, 검거, population, lat, lng)
    def districts(self) -> list[SeoulModel]:
        with MERGE_PATH.open(encoding="utf-8-sig", newline="") as file:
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

    # [수정 12/18] 배분 기준별 효과 gain(i, x): districts의 i번째 구에 신규 x대를 두었을 때의 효과
    # 탐욕·정수계획법·유전 알고리즘이 25개 구 효과의 합을 최대화한다
    def gain(self, objective: str, districts: list[SeoulModel]) -> Callable[[int, int], float]:
        if objective == "log_regression":
            return self.log_gain(districts)
        scores = self.scores(objective)
        values = [scores[district.district] for district in districts]
        return lambda index, added: values[index] * added  # A·B는 1대당 효과가 구마다 일정하다(선형)

    # [추가 12/18] 교수님 seoul_service.py(c68fd6b)의 검거율 효과 모델 그대로: 검거율 = a + b·ln(인구 1천 명당 CCTV)
    # 25개 구로 b를 추정하고, x대를 더하면 구의 예상 검거 건수가 발생 건수 × b × ln((현재 CCTV + x) / 현재 CCTV)만큼 는다고 본다
    # 효과 합이 가장 큰 배분 = 서울 전체 예상 검거율이 가장 높은 배분. 화면의 예상 검거율은 배분 기준과 상관없이 이 모델로 계산한다
    @staticmethod
    def log_gain(districts: list[SeoulModel]) -> Callable[[int, int], float]:
        import numpy as np  # 요청 때 불러온다(import main을 가볍게 유지)

        cctv = np.array([district.cctv_count for district in districts], dtype=float)
        crime = np.array([district.crime_count for district in districts], dtype=float)
        arrest = np.array([district.arrest_count for district in districts], dtype=float)
        population = np.array([district.population for district in districts], dtype=float)
        rate = arrest / crime
        slope = np.polyfit(np.log(cctv / population * 1000), rate, 1)[0]

        def gain(index: int, added: int) -> float:
            # 구 하나에 added 대를 더했을 때 늘어나는 예상 검거 건수
            return crime[index] * slope * np.log((cctv[index] + added) / cctv[index])

        return gain

    # A·B 배분 기준의 구별 점수(구 이름 → 1대당 효과). 05 지표(IndicatorModel)에서 계산한다
    # IndicatorModel은 pandas를 써서 요청 때 불러온다(import main을 가볍게 유지)
    def scores(self, objective: str) -> dict[str, float]:
        from ...domain.model.indicator_model import IndicatorModel

        frame = IndicatorModel().extract()
        values = self.regression_scores(frame) if objective == "linear_regression" else frame[SCORE_COLUMNS[objective]]
        return {str(district): float(score) for district, score in zip(frame["district"], values)}

    # [추가 12/18] B 선형 회귀 추정: 25개 구로 "검거율(%) = 절편 + 기울기 × 인구 1천 명당 CCTV"를 최소제곱으로 맞추고,
    # 신규 CCTV 1대가 늘릴 것으로 추정되는 검거 건수를 점수로 쓴다
    #   1대 → 인구 1천 명당 CCTV가 1000/인구 늘고 → 검거율이 기울기 × 1000/인구 (%p) 오르고 → 검거가 그 %p × 발생 건수 / 100 늘어난다
    # 이미 100% 이상인 구(종로구)는 더 오를 수 없다고 보고 0으로 둔다. 교수님 로그 모델과 달리 1대당 효과가 줄지 않는다
    # 주의: 25개 구의 상관관계일 뿐 CCTV가 검거율을 올린다는 인과가 아니다(05 경고). 선형이라 인구 대비 발생 건수가 많은 구가 앞선다
    @staticmethod
    def regression_scores(frame: "pd.DataFrame") -> "pd.Series":
        import numpy as np

        slope, _ = np.polyfit(frame["cctv_per_1000"], frame["arrest_rate"], 1)
        if slope <= 0:
            raise AllocationConditionError(
                "지금 데이터에서는 CCTV가 많은 구일수록 검거율이 높지 않아 선형 회귀 기준을 쓸 수 없습니다. 다른 배분 기준을 골라 주세요."
            )
        gain = slope * 1_000 / frame["population"] / 100 * frame["crime_count"]
        return gain.where(frame["arrest_rate"] < 100, 0.0)
