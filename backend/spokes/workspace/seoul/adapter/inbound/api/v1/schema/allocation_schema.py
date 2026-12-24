# [추가 12/18] POST /seoul/allocation 요청·응답 모양 (Pydantic, 키는 영어 snake_case)
# AllocationParams = 본문(화면 시뮬레이션 설정, 교수님 allocation_request.py와 이름·입력 범위가 같다)
#   [교수님 코드와 다른 곳 12/18] objective(배분 기준)가 더 있다. 보내지 않으면 교수님 방식(log_regression)
#   [교수님 코드와 다른 곳 12/23] 목표·최소·최대에 위쪽 한도가 있다 (화면 슬라이더의 최댓값과 같다. 너무 큰 값은 계산이 오래 걸린다)
# AllocationResult = 응답 (교수님 allocation_result.py(c68fd6b)와 필드가 같다). 프론트 app/seoul-cctv/simulation-form.tsx의 타입과 필드명이 같다
#   [교수님 코드와 다른 곳 12/18] objective(배분 기준)·checks(검증 3개)가 더 있다
from typing import Literal

from pydantic import BaseModel, Field

# 화면 배분 전략 목록 6개 (교수님 AllocationStrategy와 같은 값. 이름은 domain/strategies의 AllocationStrategy 클래스와 겹쳐서 다르게 둔다)
StrategyName = Literal["equal", "proportional", "weighted", "greedy", "integer_programming", "genetic"]
# 배분 기준 = 탐욕·정수계획법·유전 알고리즘이 합을 최대화하는 효과 (GainService.gain)
# log_regression: 교수님 로그 회귀(검거율 = a + b·ln(인구 1천 명당 CCTV))로 본 예상 추가 검거 건수
# arrest_gap: A 검거율 보완(검거율이 낮은 구 우선) / linear_regression: B 선형 회귀로 본 예상 추가 검거 건수
ObjectiveName = Literal["log_regression", "arrest_gap", "linear_regression"]


class AllocationParams(BaseModel):
    year: int = Field(ge=1, le=9999)  # 배분 연도
    total: int = Field(ge=1, le=5000)  # 신규 설치 목표(대)
    minimum: int = Field(ge=0, le=200)  # 자치구별 최소(대)
    maximum: int = Field(ge=1, le=200)  # 자치구별 최대(대)
    strategy: StrategyName  # 배분 전략
    objective: ObjectiveName = "log_regression"  # 배분 기준


class DistrictAllocation(BaseModel):
    district: str  # 자치구 이름
    current_cctv: int  # 현재 CCTV 대수
    added_cctv: int  # 신규 배분 대수
    current_arrest_rate: float  # 현재 검거율(%)
    expected_arrest_rate: float  # 배분 뒤 예상 검거율(%, 교수님 로그 회귀 모델)


class AllocationCheck(BaseModel):
    name: Literal["budget", "constraint", "fairness"]  # 총량 · 지역별 제약 · 형평성 검증 (한글 이름은 프론트가 붙인다)
    passed: bool
    message: str  # 화면에 보여 줄 검증 내용


class AllocationResult(BaseModel):
    year: int
    total: int
    minimum: int
    maximum: int
    strategy: StrategyName
    current_arrest_rate: float  # 서울 전체 현재 검거율(%)
    expected_arrest_rate: float  # 서울 전체 예상 검거율(%)
    districts: list[DistrictAllocation]  # 25개 구 (_merge.csv 순서)
    objective: ObjectiveName
    checks: list[AllocationCheck]  # 총량 → 지역별 제약 → 형평성 순서
