# [추가 12/18] 배분 요청
# - AllocationParams: POST /seoul/allocation 본문(화면 시뮬레이션 설정). 교수님 allocation_request.py와 이름·입력 범위가 같다
#   [교수님 코드와 다른 곳 12/18] objective(배분 기준)가 더 있다. 보내지 않으면 교수님 방식(log_regression)
# - AllocationRequest: AllocationBuilder가 만든 배분 조건. 만든 뒤에는 바뀌지 않게 읽기 전용 프로퍼티만 둔다
from collections.abc import Callable
from typing import Literal

from pydantic import BaseModel, Field

from .seoul_model import SeoulModel

# 화면 배분 전략 목록 6개 (교수님 AllocationStrategy와 같은 값. 이름은 strategy/AllocationStrategy 클래스와 겹쳐서 다르게 둔다)
StrategyName = Literal["equal", "proportional", "weighted", "greedy", "integer_programming", "genetic"]
# 배분 기준 = 탐욕·정수계획법·유전 알고리즘이 합을 최대화하는 효과 (AnalysisService.gain)
# log_regression: 교수님 로그 회귀(검거율 = a + b·ln(인구 1천 명당 CCTV))로 본 예상 추가 검거 건수
# arrest_gap: A 검거율 보완(검거율이 낮은 구 우선) / linear_regression: B 선형 회귀로 본 예상 추가 검거 건수
ObjectiveName = Literal["log_regression", "arrest_gap", "linear_regression"]


class AllocationParams(BaseModel):
    year: int = Field(ge=1, le=9999)  # 배분 연도
    total: int = Field(ge=1)  # 신규 설치 목표(대)
    minimum: int = Field(ge=0)  # 자치구별 최소(대)
    maximum: int = Field(ge=1)  # 자치구별 최대(대)
    strategy: StrategyName  # 배분 전략
    objective: ObjectiveName = "log_regression"  # 배분 기준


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
