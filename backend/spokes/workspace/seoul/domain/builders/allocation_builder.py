# [추가 12/18] 배분 조건 빌더 (Builder 패턴, 교수님 07 "이번 실습의 핵심은 Builder")
# 화면 요청 값(연도·목표·최소·최대·전략·배분 기준)과 25개 구 자료·배분 기준 효과(gain)를 하나의 AllocationRequest로 묶는다
# 예: AllocationBuilder().year(2027).total(1000).minimum(10).maximum(150).strategy("integer_programming")
#         .objective("log_regression").districts(districts).gain(gain).build()
from collections.abc import Callable

from ..entities.allocation_request import AllocationRequest
from ..entities.seoul_model import SeoulModel


class AllocationConditionError(ValueError):
    # 화면에서 고칠 수 있는 배분 조건 오류 (API 400). 메시지는 화면에 그대로 보여 준다
    pass


class AllocationBuilder:

    def __init__(self):
        self._year: int | None = None
        self._total: int | None = None
        self._minimum: int | None = None
        self._maximum: int | None = None
        self._strategy: str | None = None
        self._objective: str | None = None
        self._districts: list[SeoulModel] = []
        self._gain: Callable[[int, int], float] | None = None

    def year(self, year: int) -> "AllocationBuilder":
        self._year = year
        return self

    def total(self, total: int) -> "AllocationBuilder":
        self._total = total
        return self

    def minimum(self, minimum: int) -> "AllocationBuilder":
        self._minimum = minimum
        return self

    def maximum(self, maximum: int) -> "AllocationBuilder":
        self._maximum = maximum
        return self

    def strategy(self, strategy: str) -> "AllocationBuilder":
        self._strategy = strategy
        return self

    def objective(self, objective: str) -> "AllocationBuilder":
        self._objective = objective
        return self

    def districts(self, districts: list[SeoulModel]) -> "AllocationBuilder":
        self._districts = list(districts)
        return self

    def gain(self, gain: Callable[[int, int], float]) -> "AllocationBuilder":
        self._gain = gain
        return self

    # 조건을 확인한 뒤 AllocationRequest를 만든다. 화면 문구는 교수님 simulation-form.tsx의 확인 문구와 같다
    def build(self) -> AllocationRequest:
        if (self._year is None or self._total is None or self._minimum is None or self._maximum is None
                or self._strategy is None or self._objective is None or self._gain is None):
            raise ValueError("배분 조건(연도·목표·최소·최대·전략·배분 기준·효과)을 모두 정해야 합니다.")
        names = [district.district for district in self._districts]
        if not names or len(set(names)) != len(names):
            raise ValueError("자치구 자료가 없거나 같은 구 이름이 두 번 있습니다.")

        count = len(names)
        if self._minimum > self._maximum:
            raise AllocationConditionError("자치구별 최소 대수를 최대 대수 이하로 설정해 주세요.")
        if not count * self._minimum <= self._total <= count * self._maximum:
            raise AllocationConditionError(
                f"{count}개 구에 배분하려면 신규 설치 목표를 {count * self._minimum:,}~{count * self._maximum:,}대 범위로 설정해 주세요."
            )
        return AllocationRequest(
            year=self._year,
            total=self._total,
            minimum=self._minimum,
            maximum=self._maximum,
            strategy=self._strategy,
            objective=self._objective,
            districts=self._districts,
            gain=self._gain,
        )
