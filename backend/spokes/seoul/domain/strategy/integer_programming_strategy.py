# [추가 12/18] 정수계획법 (Integer Programming, 교수님 08 "이번 수업의 핵심 알고리즘")
# [수정 12/18] 교수님 c68fd6b의 _integer_programming 그대로: 구 i의 k번째 추가 CCTV를 0/1 변수로 두고 한계 효과의 합을 최대화한다
#   maximize Σ 한계 효과(i, 최소 + k) × y(i, k)   조건 Σ y = total - 25 × 최소, y는 0 또는 1
# 효과가 줄어드는(로그) 모델도 선형식으로 풀 수 있다. 효과는 화면에서 고른 배분 기준(AnalysisService.gain)
# scipy의 milp(HiGHS)로 푼다. scipy·numpy는 요청 때 불러온다(import main을 가볍게 유지)
from ..model.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy


class IntegerProgrammingStrategy(AllocationStrategy):

    def __init__(self):
        super().__init__()

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        import numpy as np
        from scipy.optimize import Bounds, LinearConstraint, milp

        size, low, high = len(request.districts), request.minimum, request.maximum
        units = high - low
        remaining = request.total - low * size
        if units == 0 or remaining == 0:
            return self.by_name(request, [low] * size)
        values = np.array([self.marginal(request, i, low + k) for i in range(size) for k in range(units)])
        result = milp(
            c=-values,  # milp는 최소화만 해서 -를 붙여 최대화한다
            constraints=LinearConstraint(np.ones((1, values.size)), remaining, remaining),
            integrality=np.ones(values.size),
            bounds=Bounds(0, 1),
        )
        if not result.success:
            raise ValueError("정수계획법으로 배분안을 찾지 못했습니다.")
        chosen = np.round(result.x).reshape(size, units)
        return self.by_name(request, [low + int(row.sum()) for row in chosen])
