# [추가 12/18] 총량 검증: 25개 구 배분 합계가 신규 설치 목표와 같은가
from ..model.allocation_request import AllocationRequest
from ..model.allocation_result import AllocationCheck
from .allocation_handler import AllocationHandler


class BudgetHandler(AllocationHandler):

    def __init__(self):
        super().__init__()

    def check(self, request: AllocationRequest, allocated: dict[str, int]) -> AllocationCheck:
        placed = sum(allocated.values())
        return AllocationCheck(
            name="budget",
            passed=placed == request.total,
            message=f"배분 합계 {placed:,}대 · 목표 {request.total:,}대",
        )
