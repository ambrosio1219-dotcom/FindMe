# [추가 12/18] 비례 배분 (Proportional Allocation, 교수님 08 초급)
# [수정 12/18] 교수님 c68fd6b처럼 범죄 발생 건수(_merge.csv 범죄) 비율로 나눈다 (전에는 인구 비율)
from ..entities.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy


class ProportionalStrategy(AllocationStrategy):

    def __init__(self):
        super().__init__()

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        return self.share(request, [float(district.crime_count) for district in request.districts])
