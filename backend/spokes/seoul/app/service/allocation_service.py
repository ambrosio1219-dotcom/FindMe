# [추가 12/18] 배분 서비스: 화면에서 고른 전략 이름으로 전략 객체를 골라 배분을 계산한다 (Strategy 선택)
# 구현을 마치고 테스트를 통과한 전략만 등록한다. [수정 12/18] 교수님 c68fd6b처럼 유전 알고리즘까지 6개 모두 등록
from ...domain.model.allocation_request import AllocationRequest
from ...domain.strategy.allocation_strategy import AllocationStrategy
from ...domain.strategy.equal_strategy import EqualStrategy
from ...domain.strategy.genetic_strategy import GeneticStrategy
from ...domain.strategy.greedy_strategy import GreedyStrategy
from ...domain.strategy.integer_programming_strategy import IntegerProgrammingStrategy
from ...domain.strategy.proportional_strategy import ProportionalStrategy
from ...domain.strategy.weighted_strategy import WeightedStrategy

STRATEGIES: dict[str, AllocationStrategy] = {
    "equal": EqualStrategy(),
    "proportional": ProportionalStrategy(),
    "weighted": WeightedStrategy(),
    "greedy": GreedyStrategy(),
    "integer_programming": IntegerProgrammingStrategy(),
    "genetic": GeneticStrategy(),
}


class AllocationService:

    def __init__(self):
        pass

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        return STRATEGIES[request.strategy].allocate(request)
