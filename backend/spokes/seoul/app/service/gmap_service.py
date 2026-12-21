from pathlib import Path  # [추가 12/17] police_station.csv 저장 경로


class GMAPService:

    def __init__(self):
        # 초기화 코드 작성
        pass

    # [추가 12/17] 03 Geocoding: 경찰서 이름 → Google Geocoding API → 주소·위도·경도 → 자치구 (교수님 03단계, 선택 실습)
    # [수정 12/17] 교수님 저장소(police_station.csv)처럼 구마다 1곳, 25개: 구 이름 경찰서, 중구는 중부경찰서
    # 서울경찰청 31개 중 같은 구의 두 번째 경찰서(남대문·혜화·종암·서부·방배·수서)는 빼서 구 이름으로 합칠 때 줄이 늘지 않게 한다
    POLICE_STATIONS = (
        "서울중부경찰서", "서울종로경찰서", "서울서대문경찰서", "서울용산경찰서", "서울성북경찰서",
        "서울동대문경찰서", "서울마포경찰서", "서울영등포경찰서", "서울성동경찰서", "서울동작경찰서",
        "서울광진경찰서", "서울강북경찰서", "서울금천경찰서", "서울중랑경찰서", "서울강남경찰서",
        "서울관악경찰서", "서울강서경찰서", "서울강동경찰서", "서울구로경찰서", "서울서초경찰서",
        "서울양천경찰서", "서울송파경찰서", "서울노원경찰서", "서울은평경찰서", "서울도봉경찰서",
    )
    GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"
    KEY_NAME = "GOOGLE_GEOCODING_API_KEY"  # backend/.env의 서버용 키 (애플리케이션 제한 없음, Geocoding API만). 브라우저 지도용 GOOGLE_MAPS_API_KEY와 다른 키
    COLUMNS = ["police_station", "address", "latitude", "longitude", "district"]

    def extract_police(self):
        # 경찰서 위치 좌표 추출: 25개 경찰서(구마다 1곳)마다 Geocoding을 한 번씩 불러 DataFrame으로 돌려준다 (예: 서울종로경찰서 → 종로구)
        # 하나라도 실패하면 그 경찰서 이름과 이유로 멈춘다. 호출 1번 = 무료 사용량 1건
        import pandas as pd

        self.read_key()  # 키가 없으면 호출 전에 멈춘다
        rows = []
        for name in self.POLICE_STATIONS:
            rows.append(self.geocode(name))
        self.print_table(rows)  # [수정 12/17] 한 줄씩 출력하던 것을 다 조회한 뒤 표로 출력
        return pd.DataFrame(rows, columns=self.COLUMNS)

    def print_table(self, rows: list[dict]) -> None:
        # [추가 12/17] 조회 결과를 터미널에 표로 출력한다: 구 가나다순, 주소는 앞의 "대한민국 서울특별시"를 뗀다
        # 한글은 터미널에서 두 칸을 차지해서 글자 수가 아니라 화면 너비로 칸을 맞춘다
        import unicodedata

        def width(text: str) -> int:
            return sum(2 if unicodedata.east_asian_width(char) in "WF" else 1 for char in text)

        headers = self.TABLE_HEADERS
        body = self.table_rows(rows)
        sizes = [max(width(cells[i]) for cells in [headers, *body]) + 2 for i in range(len(headers))]

        def border(left: str, middle: str, right: str) -> str:
            return left + middle.join("─" * size for size in sizes) + right

        def line(cells: list[str], center: bool) -> str:
            parts = []
            for text, size in zip(cells, sizes):
                gap = size - width(text)
                before = gap // 2 if center else 1  # 머리글은 가운데, 내용은 왼쪽 정렬
                parts.append(" " * before + text + " " * (gap - before))
            return "│" + "│".join(parts) + "│"

        print(border("┌", "┬", "┐"))
        print(line(headers, center=True))
        for cells in body:
            print(border("├", "┼", "┤"))
            print(line(cells, center=False))
        print(border("└", "┴", "┘"))

    # [추가 12/17] 터미널 표와 police_station.csv는 같은 머리글·같은 값을 쓴다 (crime.csv·population.csv처럼 한글 머리글, utf-8-sig)
    TABLE_HEADERS = ["구", "경찰서", "위도", "경도", "주소"]
    POLICE_CSV = Path(__file__).resolve().parents[2] / "data" / "police_station.csv"

    def table_rows(self, rows: list[dict]) -> list[list[str]]:
        # 구·경찰서 가나다순, 주소는 앞의 "대한민국 서울특별시"를 뗀다
        # 좌표는 구글 정밀도(소수 7자리)로 반올림한다: 37.64200599999999 → 37.642006 (extract_police의 DataFrame 값은 그대로)
        return [
            [row["district"], row["police_station"], str(round(row["latitude"], 7)), str(round(row["longitude"], 7)),
             row["address"].removeprefix("대한민국 ").removeprefix("서울특별시 ")]
            for row in sorted(rows, key=lambda row: (row["district"], row["police_station"]))
        ]

    def save_police(self, rows: list[dict]) -> Path:
        # 표와 같은 내용을 backend/launcher/seoul/data/police_station.csv로 저장한다 (있으면 덮어씀)
        import csv

        with open(self.POLICE_CSV, "w", encoding="utf-8-sig", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(self.TABLE_HEADERS)
            writer.writerows(self.table_rows(rows))
        return self.POLICE_CSV

    def read_key(self) -> str:
        # main.py와 같은 backend/.env에서 키를 읽는다. 키 값은 출력하지 않는다
        import os

        from dotenv import load_dotenv

        load_dotenv(Path(__file__).resolve().parents[4] / ".env")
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

# [추가 12/17] 터미널에서 실행: backend 폴더에서 python -m spokes.seoul.app.service.gmap_service
if __name__ == "__main__":
    service = GMAPService()
    frame = service.extract_police()
    print(f"저장했습니다: {service.save_police(frame.to_dict('records'))}")  # [추가 12/17] 표 내용을 police_station.csv로
