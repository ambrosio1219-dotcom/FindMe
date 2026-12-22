# [추가 12/22] 구글 위치 조회(출력 어댑터) = 출력 포트 GeocodingPort의 약속을 Google Geocoding API로 지키는 곳
# 옛 gmap_service.py(GMAPService)에서 구글을 부르는 부분을 옮긴 것. API 키와 응답 모양은 여기서만 안다
from pathlib import Path

from ....use_cases.ports.output_port import GeocodingPort

# backend/.env (parents[0] = gateway, [1] = outbound, [2] = adapter, [3] = seoul, [4] = workspace, [5] = spokes, [6] = backend)
ENV_PATH = Path(__file__).resolve().parents[6] / ".env"


class GoogleGeocodingGateway(GeocodingPort):

    def __init__(self):
        pass

    GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"
    KEY_NAME = "GOOGLE_GEOCODING_API_KEY"  # backend/.env의 서버용 키 (애플리케이션 제한 없음, Geocoding API만). 브라우저 지도용 GOOGLE_MAPS_API_KEY와 다른 키

    # 키가 없으면 호출 전에 멈춘다
    def check_ready(self) -> None:
        self.read_key()

    def read_key(self) -> str:
        # main.py와 같은 backend/.env에서 키를 읽는다. 키 값은 출력하지 않는다
        import os

        from dotenv import load_dotenv

        load_dotenv(ENV_PATH)
        key = os.getenv(self.KEY_NAME, "").strip()
        if not key:
            raise ValueError(f"backend/.env에 {self.KEY_NAME}가 없습니다.")
        return key

    def geocode(self, name: str) -> dict:
        # 경찰서 하나의 주소와 좌표를 조회한다. 자치구는 주소 글자가 아니라 응답의 행정구역 항목(sublocality_level_1)에서 꺼낸다
        # [수정 12/17] 주소 글자에서 "~구"를 찾으면 "강북경찰서입구"처럼 잘못 잡히고, "서울특별시 노원경찰서"처럼 구가 없는 주소도 있었다
        result = self.request({"address": name, "region": "kr"}, name)
        address = result["formatted_address"]
        if "서울특별시" not in address:
            raise ValueError(f"{name}의 주소가 서울이 아닙니다: {address}")
        location = result["geometry"]["location"]
        district = self.find_district(result)
        if district is None:
            # 주소에 구가 없으면 좌표로 구를 한 번 더 조회한다 (역지오코딩, 무료 사용량 1건 더)
            latlng = f"{location['lat']},{location['lng']}"
            district = self.find_district(self.request({"latlng": latlng, "result_type": "sublocality_level_1"}, name))
        if district is None:
            raise ValueError(f"{name}의 자치구를 찾지 못했습니다: {address}")
        return {
            "police_station": name,
            "address": address,
            "latitude": location["lat"],
            "longitude": location["lng"],
            "district": district,
        }

    def request(self, params: dict, name: str) -> dict:
        # Geocoding API를 한 번 부르고 첫 번째 결과를 돌려준다. 실패하면 경찰서 이름과 구글이 알려 준 이유로 멈춘다 (키는 메시지에 없음)
        import json
        import urllib.parse
        import urllib.request

        query = urllib.parse.urlencode({**params, "language": "ko", "key": self.read_key()})
        with urllib.request.urlopen(f"{self.GEOCODE_URL}?{query}", timeout=10) as response:
            body = json.loads(response.read().decode("utf-8"))
        if body.get("status") != "OK":
            raise ValueError(f"{name} 위치를 찾지 못했습니다: {body.get('status')} {body.get('error_message', '')}".strip())
        return body["results"][0]

    def find_district(self, result: dict) -> str | None:
        # 응답의 행정구역 항목 중 자치구(sublocality_level_1, "~구")를 찾는다. 없으면 None
        for component in result.get("address_components", []):
            if "sublocality_level_1" in component["types"] and component["long_name"].endswith("구"):
                return component["long_name"]
        return None
