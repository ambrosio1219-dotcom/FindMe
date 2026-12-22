# [추가 12/18] 배분 전략 (Strategy 패턴, 교수님 07 "CCTV 배분 알고리즘 교체")
# 모든 전략은 같은 약속을 지킨다: 구 이름 → 신규 배분 대수(정수), 합 = total, 구마다 minimum~maximum
# [수정 12/18] 계산은 교수님 seoul_service.py(c68fd6b)의 _share·_greedy·_integer_programming·_genetic과 같다
# 구 순서는 _merge.csv 순서(request.districts)이고, 같은 값이면 앞 순서 구가 먼저 받는다(교수님과 같음)
import heapq
from abc import ABC, abstractmethod

from ..entities.allocation_request import AllocationRequest


class AllocationStrategy(ABC):

    def __init__(self):
        pass

    @abstractmethod
    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        ...

    # 교수님 _share (균등·비례·가중치 배분이 같이 쓴다)
    # 최소 대수를 먼저 주고, 남은 대수는 한 대씩 '가중치 ÷ (받은 대수 + 1)'이 가장 큰 구에 준다
    @staticmethod
    def share(request: AllocationRequest, weights: list[float]) -> dict[str, int]:
        low, high = request.minimum, request.maximum
        added = [low] * len(weights)
        heap = [(-weight, i) for i, weight in enumerate(weights) if low < high]
        heapq.heapify(heap)
        for _ in range(request.total - low * len(weights)):
            _, i = heapq.heappop(heap)
            added[i] += 1
            if added[i] < high:
                heapq.heappush(heap, (-weights[i] / (added[i] - low + 1), i))
        return AllocationStrategy.by_name(request, added)

    # 교수님 marginal: 구 하나에 한 대를 더 줄 때 늘어나는 효과(배분 기준)
    @staticmethod
    def marginal(request: AllocationRequest, index: int, added: int) -> float:
        return request.gain(index, added + 1) - request.gain(index, added)

    # 구 순서대로 계산한 대수 목록 → 구 이름 → 대수
    @staticmethod
    def by_name(request: AllocationRequest, added: list[int]) -> dict[str, int]:
        return {district.district: int(count) for district, count in zip(request.districts, added)}
