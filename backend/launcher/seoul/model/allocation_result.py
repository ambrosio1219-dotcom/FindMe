# [추가 12/18] 배분 결과 = POST /seoul/allocation 응답 (Pydantic, 키는 영어 snake_case)
# 교수님 allocation_result.py(c68fd6b)와 필드가 같다. 프론트 app/seoul-cctv/simulation-form.tsx의 타입과 필드명이 같다
# [교수님 코드와 다른 곳 12/18] AllocationResult에 objective(배분 기준)·checks(검증 3개)가 더 있다
from typing import Literal

from pydantic import BaseModel

from .allocation_request import ObjectiveName, StrategyName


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
