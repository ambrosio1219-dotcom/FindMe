# [추가 12/18] 가중치 배분 (Weighted Allocation, 교수님 08 초급 "복합 가중치 배분")
# [수정 12/18] 교수님 c68fd6b의 _demand 그대로: 인구 대비 발생률 40%·CCTV 부족도 30%·인구수 20%·검거율 보완 필요도 10%
# (각 지표 min-max, 05 실습의 가정) 점수 비율로 나눈다. 점수가 0인 구도 조금은 받게 0.01을 더한다. 배분 기준과는 상관없다
from ..entities.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy

DEMAND_WEIGHTS = {"crime_per_10k": 0.4, "cctv_shortage": 0.3, "population": 0.2, "arrest_gap": 0.1}


class WeightedStrategy(AllocationStrategy):

    def __init__(self):
        super().__init__()

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        import numpy as np  # 요청 때 불러온다(import main을 가볍게 유지)

        cctv = np.array([district.cctv_count for district in request.districts], dtype=float)
        crime = np.array([district.crime_count for district in request.districts], dtype=float)
        arrest = np.array([district.arrest_count for district in request.districts], dtype=float)
        population = np.array([district.population for district in request.districts], dtype=float)
        rate = arrest / crime

        def scale(values):
            values = np.asarray(values, dtype=float)
            return (values - values.min()) / (values.max() - values.min())

        score = (
            DEMAND_WEIGHTS["crime_per_10k"] * scale(crime / population)
            + DEMAND_WEIGHTS["cctv_shortage"] * (1 - scale(cctv / population))
            + DEMAND_WEIGHTS["population"] * scale(population)
            + DEMAND_WEIGHTS["arrest_gap"] * (1 - scale(rate))
        )
        return self.share(request, list(score + 0.01))
