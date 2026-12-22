# [추가 12/18] 탐욕 알고리즘 (Greedy Algorithm, 교수님 08 중급 "추정되는 추가 효과가 가장 큰 곳부터 배분")
# [수정 12/18] 교수님 c68fd6b의 _greedy 그대로: 최소 대수를 준 뒤, 한 대를 더했을 때 효과(배분 기준)가 가장 많이 느는 구에 한 대씩 준다
from ..entities.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy


class GreedyStrategy(AllocationStrategy):

    def __init__(self):
        super().__init__()

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        import heapq

        size, low, high = len(request.districts), request.minimum, request.maximum
        added = [low] * size
        heap = [(-self.marginal(request, i, low), i) for i in range(size) if low < high]
        heapq.heapify(heap)
        for _ in range(request.total - low * size):
            _, i = heapq.heappop(heap)
            added[i] += 1
            if added[i] < high:
                heapq.heappush(heap, (-self.marginal(request, i, added[i]), i))
        return self.by_name(request, added)
