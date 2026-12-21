# [추가 12/18] 서울 서비스 (Facade, 교수님 06 "하나의 요청을 받아 조건 구성부터 결과 검증까지 조율")
# [수정 12/18] 교수님 c68fd6b처럼 컨트롤러가 받은 AllocationParams를 그대로 받아, 예상 검거율이 가장 높아지는 구별 배분을 돌려준다
# 교수님은 이 파일 하나에서 계산하고, 우리는 Builder(배분 조건) → Strategy(배분) → Handler(검증)로 나눠 같은 계산을 한다
# [교수님 코드와 다른 곳 12/18] 배분 기준(objective: A·B)을 고를 수 있고, 검증 3개(checks)를 더 돌려준다
from ...domain.builder.allocation_builder import AllocationBuilder
from ...domain.handler.budget_handler import BudgetHandler
from ...domain.handler.constraint_handler import ConstraintHandler
from ...domain.handler.fairness_handler import FairnessHandler
from ...domain.model.allocation_request import AllocationParams
from ...domain.model.allocation_result import AllocationResult, DistrictAllocation
from .allocation_service import AllocationService
from .analysis_service import AnalysisService


class SeoulService:

    def __init__(self):
        self.analysis_service = AnalysisService()
        self.allocation_service = AllocationService()

    def allocate(self, params: AllocationParams) -> AllocationResult:
        districts = self.analysis_service.districts()
        request = (
            AllocationBuilder()
            .year(params.year)
            .total(params.total)
            .minimum(params.minimum)
            .maximum(params.maximum)
            .strategy(params.strategy)
            .objective(params.objective)
            .districts(districts)
            .gain(self.analysis_service.gain(params.objective, districts))
            .build()
        )
        allocated = self.allocation_service.allocate(request)

        chain = BudgetHandler()
        chain.set_next(ConstraintHandler()).set_next(FairnessHandler())

        # 예상 검거율은 배분 기준과 상관없이 교수님 로그 회귀 모델로 계산한다
        effect = request.gain if request.objective == "log_regression" else self.analysis_service.log_gain(districts)
        added = [allocated[district.district] for district in request.districts]
        crime_sum = sum(district.crime_count for district in request.districts)
        arrest_sum = sum(district.arrest_count for district in request.districts)
        expected_arrests = sum(effect(i, x) for i, x in enumerate(added))

        return AllocationResult(
            year=request.year,
            total=request.total,
            minimum=request.minimum,
            maximum=request.maximum,
            strategy=params.strategy,
            current_arrest_rate=round(arrest_sum / crime_sum * 100, 2),
            expected_arrest_rate=round((arrest_sum + expected_arrests) / crime_sum * 100, 2),
            districts=[
                DistrictAllocation(
                    district=district.district,
                    current_cctv=district.cctv_count,
                    added_cctv=added[i],
                    current_arrest_rate=round(district.arrest_count / district.crime_count * 100, 2),
                    expected_arrest_rate=round(
                        (district.arrest_count / district.crime_count + effect(i, added[i]) / district.crime_count) * 100, 2
                    ),
                )
                for i, district in enumerate(request.districts)
            ],
            objective=params.objective,
            checks=chain.handle(request, allocated),
        )
