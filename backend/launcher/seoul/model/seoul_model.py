# [추가 12/18] 서울 모델 = derived_data/_merge.csv 한 줄(자치구 하나). _merge.csv 스키마(열)를 읽기 전용 프로퍼티로 둔다
# 열 이름 범죄·검거는 GET /seoul/map(DistrictMap)과 같은 crime_count·arrest_count로 부른다
class SeoulModel:

    def __init__(self, district: str, cctv_count: int, crime_count: int, arrest_count: int,
                 population: int, lat: float, lng: float):
        self._district = district
        self._cctv_count = cctv_count
        self._crime_count = crime_count
        self._arrest_count = arrest_count
        self._population = population
        self._lat = lat
        self._lng = lng

    @property
    def district(self) -> str:
        return self._district  # 자치구 이름 (_merge.csv district)

    @property
    def cctv_count(self) -> int:
        return self._cctv_count  # CCTV 대수, 2025년 (cctv_count)

    @property
    def crime_count(self) -> int:
        return self._crime_count  # 5대 범죄 발생 건수, 2021년 (범죄)

    @property
    def arrest_count(self) -> int:
        return self._arrest_count  # 5대 범죄 검거 건수, 2021년 (검거)

    @property
    def population(self) -> int:
        return self._population  # 등록인구, 2025년 (population)

    @property
    def lat(self) -> float:
        return self._lat  # 경찰서 위도 (lat)

    @property
    def lng(self) -> float:
        return self._lng  # 경찰서 경도 (lng)
