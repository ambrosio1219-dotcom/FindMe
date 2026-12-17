# [추가 12/17] GET /seoul/indicators 응답 모양 (Pydantic, 키는 영어 snake_case)
# pandas를 불러오지 않는 파일로 따로 둔다: main.py가 이 파일을 불러와도 import main이 가볍게 유지된다
# 프론트 components/seoul-indicator-table.tsx의 타입과 필드명이 같다
from pydantic import BaseModel


class DistrictIndicator(BaseModel):
    rank: int  # need_score가 큰 순서 (1 = 가장 먼저 배분할 구)
    district: str  # 자치구 이름
    cctv_count: int  # CCTV 대수
    crime_count: int  # 5대 범죄 발생건수 합
    arrest_count: int  # 5대 범죄 검거수 합
    population: int  # 등록인구
    cctv_per_1000: float  # CCTV 밀도: 인구 1천 명당 대수
    crime_per_10000: float  # 범죄 발생률: 인구 1만 명당 건수
    arrest_rate: float  # 전체 검거율(%), 100을 넘을 수 있다
    crime_rate_score: float  # 발생률 점수 (0~1)
    cctv_shortage_score: float  # CCTV 부족도 점수 (0~1)
    population_score: float  # 인구수 점수 (0~1)
    arrest_gap_score: float  # 검거율 보완 필요도 점수 (0~1)
    need_score: float  # 치안 수요 점수 (0~1) = 점수 4개 × 가중치의 합


class IndicatorResult(BaseModel):
    cctv_year: int  # CCTV 기준 연도
    crime_year: int  # 범죄 기준 연도
    population_year: int  # 인구 기준 연도
    weights: dict[str, float]  # 점수 이름(crime_rate_score 등) → 가중치
    districts: list[DistrictIndicator]  # 25개 구, rank 순서
