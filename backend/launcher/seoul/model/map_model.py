from pydantic import BaseModel


class DistrictMap(BaseModel):
    district: str
    crime_count: int
    arrest_count: int
    crime_per_10k: float
    cctv_count: int
    population: int
    station_lat: float
    station_lng: float
    # 구 경계 바깥 고리의 [경도, 위도] 좌표 목록
    boundary: list[list[float]]
