# [추가 12/18] 균등 배분 (Equal Allocation, 교수님 08 초급): 모든 구에 같은 가중치로 나눈다
from ..entities.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy


class EqualStrategy(AllocationStrategy):

    def __init__(self):
        super().__init__()

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        return self.share(request, [1.0] * len(request.districts))
