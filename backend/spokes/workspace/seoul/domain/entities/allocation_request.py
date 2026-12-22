# [추가 12/18] 배분 요청 = AllocationBuilder가 만든 배분 조건. 만든 뒤에는 바뀌지 않게 읽기 전용 프로퍼티만 둔다
# [수정 12/22] POST 본문 모양(AllocationParams)은 adapter/inbound/api/v1/schema/allocation_schema.py로 옮겼다
from collections.abc import Callable

from .seoul_model import SeoulModel


class AllocationRequest:

    def __init__(self, year: int, total: int, minimum: int, maximum: int, strategy: str, objective: str,
                 districts: list[SeoulModel], gain: Callable[[int, int], float]):
        self._year = year
        self._total = total
        self._minimum = minimum
        self._maximum = maximum
        self._strategy = strategy
        self._objective = objective
        self._districts = tuple(districts)
        self._gain = gain

    @property
    def year(self) -> int:
        return self._year

    @property
    def total(self) -> int:
        return self._total

    @property
    def minimum(self) -> int:
        return self._minimum

    @property
    def maximum(self) -> int:
        return self._maximum

    @property
    def strategy(self) -> str:
        return self._strategy

    @property
    def objective(self) -> str:
        return self._objective

    @property
    def districts(self) -> tuple[SeoulModel, ...]:
        return self._districts  # 25개 구 (_merge.csv 순서)

    @property
    def gain(self) -> Callable[[int, int], float]:
        # gain(i, x): districts의 i번째 구에 신규 x대를 두었을 때의 효과(배분 기준). 클수록 좋다
        return self._gain
