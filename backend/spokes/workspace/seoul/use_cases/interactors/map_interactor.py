# [추가 12/18] 지도 = GET /seoul/map. 25개 구의 병합 자료와 경계를 구 이름으로 합친다 (계산은 교수님 map_service.py와 같음)
# [수정 12/22] 입력 포트 MapUseCase의 구현(인터랙터). 파일은 출력 포트가 읽는다
from ..ports.input_port import MapUseCase
from ..ports.repository_port import SeoulRepositoryPort


class MapInteractor(MapUseCase):

    def __init__(self, repository: SeoulRepositoryPort):
        self.repository = repository

    def district_maps(self) -> list[dict]:
        districts = {district.district: district for district in self.repository.read_districts()}
        district_maps = []
        for name, boundary in self.repository.read_boundaries().items():
            if name not in districts:
                raise ValueError(f"병합 자료에 없는 구가 있습니다: {name}")
            district = districts[name]
            district_maps.append({
                "district": name,
                "crime_count": district.crime_count,
                "arrest_count": district.arrest_count,
                "crime_per_10k": round(district.crime_count / district.population * 10000, 1),
                "cctv_count": district.cctv_count,
                "population": district.population,
                "station_lat": district.lat,
                "station_lng": district.lng,
                "boundary": boundary,
            })
        return district_maps
