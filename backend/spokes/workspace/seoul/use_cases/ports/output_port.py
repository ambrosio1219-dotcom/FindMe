# [추가 12/22] 위치 조회 출력 포트 = 이름으로 주소·좌표·자치구를 찾아 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어느 지도 서비스인지는 모른다. 실제 코드는 adapter/outbound/gateway/google_geocoding_gateway.py
from abc import ABC, abstractmethod


class GeocodingPort(ABC):

    # 조회할 준비(API 키)가 됐는지 확인한다. 안 됐으면 ValueError
    @abstractmethod
    def check_ready(self) -> None:
        ...

    # 경찰서 하나 → {"police_station", "address", "latitude", "longitude", "district"}. 찾지 못하면 이유를 담은 ValueError
    @abstractmethod
    def geocode(self, name: str) -> dict:
        ...
