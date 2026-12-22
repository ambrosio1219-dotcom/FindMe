# [추가 12/18] 배분 = POST /seoul/allocation (Facade, 교수님 06 "하나의 요청을 받아 조건 구성부터 결과 검증까지 조율")
# 교수님은 seoul_service.py 하나에서 계산하고, 우리는 Builder(배분 조건) → Strategy(배분) → Handler(검증)로 나눠 같은 계산을 한다
# [교수님 코드와 다른 곳 12/18] 배분 기준(objective: A·B)을 고를 수 있고, 검증 3개(checks)를 더 돌려준다
# [수정 12/22] 입력 포트 AllocationUseCase의 구현(인터랙터). 옛 SeoulService·AllocationService를 합쳤다
from dataclasses import asdict

from ...domain.builders.allocation_builder import AllocationBuilder
from ...domain.handlers.budget_handler import BudgetHandler
from ...domain.handlers.constraint_handler import ConstraintHandler
from ...domain.handlers.fairness_handler import FairnessHandler
from ...domain.services.gain_service import GainService
from ...domain.strategies.allocation_strategy import AllocationStrategy
from ...domain.strategies.equal_strategy import EqualStrategy
from ...domain.strategies.genetic_strategy import GeneticStrategy
from ...domain.strategies.greedy_strategy import GreedyStrategy
from ...domain.strategies.integer_programming_strategy import IntegerProgrammingStrategy
from ...domain.strategies.proportional_strategy import ProportionalStrategy
from ...domain.strategies.weighted_strategy import WeightedStrategy
from ..ports.input_port import AllocationUseCase
from ..ports.repository_port import SeoulRepositoryPort
from .indicator_reader import read_indicator_frame

# 화면에서 고른 전략 이름 → 전략 객체. 구현을 마치고 테스트를 통과한 전략만 등록한다
STRATEGIES: dict[str, AllocationStrategy] = {
    "equal": EqualStrategy(),
    "proportional": ProportionalStrategy(),
    "weighted": WeightedStrategy(),
    "greedy": GreedyStrategy(),
    "integer_programming": IntegerProgrammingStrategy(),
    "genetic": GeneticStrategy(),
}


class AllocationInteractor(AllocationUseCase):

    def __init__(self, repository: SeoulRepositoryPort):
        self.repository = repository
        self.gain_service = GainService()

    def allocate(self, year: int, total: int, minimum: int, maximum: int, strategy: str, objective: str) -> dict:
        districts = self.repository.read_districts()
        # 05 지표 표는 A·B 기준에만 필요하다 (교수님 로그 회귀는 병합 자료만 쓴다)
        indicators = None if objective == "log_regression" else read_indicator_frame(self.repository)
        request = (
            AllocationBuilder()
            .year(year)
            .total(total)
            .minimum(minimum)
            .maximum(maximum)
            .strategy(strategy)
            .objective(objective)
            .districts(districts)
            .gain(self.gain_service.gain(objective, districts, indicators))
            .build()
        )
        allocated = STRATEGIES[request.strategy].allocate(request)

        chain = BudgetHandler()
        chain.set_next(ConstraintHandler()).set_next(FairnessHandler())

        # 예상 검거율은 배분 기준과 상관없이 교수님 로그 회귀 모델로 계산한다
        effect = request.gain if request.objective == "log_regression" else self.gain_service.log_gain(districts)
        added = [allocated[district.district] for district in request.districts]
        crime_sum = sum(district.crime_count for district in request.districts)
        arrest_sum = sum(district.arrest_count for district in request.districts)
        expected_arrests = sum(effect(i, x) for i, x in enumerate(added))

        return {
            "year": request.year,
            "total": request.total,
            "minimum": request.minimum,
            "maximum": request.maximum,
            "strategy": request.strategy,
            "current_arrest_rate": round(arrest_sum / crime_sum * 100, 2),
            "expected_arrest_rate": round((arrest_sum + expected_arrests) / crime_sum * 100, 2),
            "districts": [
                {
                    "district": district.district,
                    "current_cctv": district.cctv_count,
                    "added_cctv": added[i],
                    "current_arrest_rate": round(district.arrest_count / district.crime_count * 100, 2),
                    "expected_arrest_rate": round(
                        (district.arrest_count / district.crime_count + effect(i, added[i]) / district.crime_count) * 100, 2
                    ),
                }
                for i, district in enumerate(request.districts)
            ],
            "objective": request.objective,
            "checks": [asdict(check) for check in chain.handle(request, allocated)],
        }
