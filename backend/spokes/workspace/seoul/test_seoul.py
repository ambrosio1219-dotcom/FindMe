# [추가 12/17] 서울 CCTV 04 병합·05 지표·GET /seoul/indicators 테스트
# 실행: backend 폴더에서 python -m pytest spokes/workspace/seoul/test_seoul.py -v
import csv
import io
import json
import subprocess
import sys
import unicodedata
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

import main
from spokes.launcher.feature.adapter.inbound.api.v1.router import feature_router
from spokes.launcher.feature.adapter.outbound.repositories import feature_repository
from spokes.workspace.seoul.adapter.inbound.api.v1.router import indicator_router
from spokes.workspace.seoul.adapter.inbound.cli.police_station_cli import print_table
from spokes.workspace.seoul.adapter.outbound.gateway.google_geocoding_gateway import GoogleGeocodingGateway
from spokes.workspace.seoul.adapter.outbound.repositories.seoul_file_repository import DATA_DIR, SeoulFileRepository
from spokes.workspace.seoul.domain.entities.cctv_model import CctvModel
from spokes.workspace.seoul.domain.entities.crime_model import CrimeModel
from spokes.workspace.seoul.domain.entities.district_model import DistrictModel
from spokes.workspace.seoul.domain.entities.indicator_model import WEIGHTS, IndicatorModel
from spokes.workspace.seoul.domain.entities.population_model import PopulationModel
from spokes.workspace.seoul.use_cases.interactors.police_station_interactor import PoliceStationInteractor

BACKEND_DIR = Path(__file__).resolve().parents[3]


class StubDistrictModel:
    # 04 병합 결과 대신 정해 둔 표를 돌려준다. 첫 줄은 교수님 사이트의 송파구 2021년 예시 숫자다
    def extract(self) -> pd.DataFrame:
        return pd.DataFrame({
            "district": ["송파구", "가구", "나구"],
            "cctv_count": [2520, 1000, 3000],
            "crime_count": [4714, 1000, 2000],
            "arrest_count": [3266, 1000, 1000],
            "population": [663965, 100000, 300000],
        })


def test_indicator_formulas():
    frame = IndicatorModel(StubDistrictModel()).extract().set_index("district")

    # 교수님 사이트 예시: 송파구 CCTV 밀도 3.80, 발생률 71.00, 검거율 69.28%
    songpa = frame.loc["송파구"]
    assert round(songpa["cctv_per_1000"], 2) == 3.80
    assert round(songpa["crime_per_10000"], 2) == 71.00
    assert round(songpa["arrest_rate"], 2) == 69.28

    # 점수는 0~1로 맞추고, CCTV 밀도·검거율은 낮을수록 점수가 높다
    for name in WEIGHTS:
        assert frame[name].min() == pytest.approx(0) and frame[name].max() == pytest.approx(1)
    assert frame["cctv_shortage_score"].idxmax() == frame["cctv_per_1000"].idxmin()
    assert frame["arrest_gap_score"].idxmax() == frame["arrest_rate"].idxmin()
    assert frame["crime_rate_score"].idxmax() == frame["crime_per_10000"].idxmax()
    assert frame["population_score"].idxmax() == frame["population"].idxmax()

    expected = sum(frame[name] * weight for name, weight in WEIGHTS.items())
    assert frame["need_score"].tolist() == pytest.approx(expected.tolist())
    assert sum(WEIGHTS.values()) == pytest.approx(1)


def test_merge_stops_on_district_mismatch():
    repository = SeoulFileRepository()
    model = DistrictModel(
        CctvModel(repository.read_table("cctv")), CrimeModel(repository.read_table("crime")), PopulationModel(repository.read_table("population")),
    )
    real = model.population_model.extract
    model.population_model.extract = lambda: real().replace({"district": {"중구": "중구청"}})
    with pytest.raises(ValueError, match="자치구가 서로 다릅니다"):
        model.extract()


@pytest.fixture
def client():
    return TestClient(main.app)


def test_api_ok(client):
    response = client.get("/seoul/indicators")
    assert response.status_code == 200
    body = response.json()

    assert (body["cctv_year"], body["crime_year"], body["population_year"]) == (2025, 2021, 2025)
    assert body["weights"] == WEIGHTS
    districts = body["districts"]
    assert len(districts) == 25 and len({row["district"] for row in districts}) == 25
    assert [row["rank"] for row in districts] == list(range(1, 26))
    scores = [row["need_score"] for row in districts]
    assert scores == sorted(scores, reverse=True) and 0 <= min(scores) and max(scores) <= 1

    # 원본 합계와 맞는지: CCTV 2025 108,947대, 범죄 2021 발생 80,445·검거 58,012, 인구 2025 9,579,177명
    totals = [sum(row[key] for row in districts) for key in ("cctv_count", "crime_count", "arrest_count", "population")]
    assert totals == [108947, 80445, 58012, 9579177]


def test_api_503_hides_internal_error(client, monkeypatch):
    def broken():
        raise ValueError("내부 경로 C:/secret/crime.csv")

    monkeypatch.setattr(indicator_router.service, "read_indicators", broken)
    response = client.get("/seoul/indicators")
    assert response.status_code == 503
    assert response.json() == {"detail": "서울 CCTV 지표 데이터를 불러오지 못했습니다."}


def test_import_main_does_not_load_pandas():
    # 운영(Vercel)에서 import main이 가볍게 유지되는지: pandas는 지표 요청 때만 불러온다
    code = "import sys, main; assert 'pandas' not in sys.modules"
    subprocess.run([sys.executable, "-c", code], cwd=BACKEND_DIR, check=True, capture_output=True)


# [추가 12/17] 업로드 → seoul/data 자동 변환. 열린데이터광장 통계표와 같은 모양의 작은 원본을 만들어 올린다
ORIGIN = {"Origin": "http://127.0.0.1:5173"}  # 업로드 라우터에는 require_frontend가 걸려 있다
NAMES = [f"{index:02d}구" for index in range(25)]
CRIMES = ["살인", "강도", "강간·강제추행", "절도", "폭력"]


def raw_crime_csv() -> bytes:
    # 2013년은 구별 값이 모두 "-"(빼야 함), 2021년은 숫자. 00구 살인 검거만 "-"
    columns = [(year, crime, kind) for year in ("2013", "2021") for crime in ["소계", *CRIMES] for kind in ("발생", "검거")]
    lines = [
        ["자치구별(1)", "자치구별(2)", *[year for year, _, _ in columns]],
        ["자치구별(1)", "자치구별(2)", *["합계"] * len(columns)],
        ["자치구별(1)", "자치구별(2)", *[crime for _, crime, _ in columns]],
        ["자치구별(1)", "자치구별(2)", *[kind for _, _, kind in columns]],
        ["합계", "소계", *["1"] * len(columns)],
    ]
    for index, name in enumerate(NAMES):
        values = ["-" if year == "2013" else str(index + 1) for year, _, _ in columns]
        if index == 0:
            values[columns.index(("2021", "살인", "검거"))] = "-"
        lines.append(["", name, *values])
    return ("\n".join(",".join(line) for line in lines) + "\n").encode("utf-8")


def raw_population_csv(period: str) -> bytes:
    groups = [("세대 (세대)", "소계")] + [(group, sub) for group in ("계 (명)", "한국인 (명)", "등록외국인 (명)") for sub in ("소계", "남자", "여자")]
    groups += [("세대당인구 (명)", "소계"), ("65세이상고령자 (명)", "소계")]
    lines = [
        ["동별(1)", "동별(2)", *[period] * len(groups)],
        ["동별(1)", "동별(2)", *[group for group, _ in groups]],
        ["동별(1)", "동별(2)", *[sub for _, sub in groups]],
        ["합계", "소계", *["1"] * len(groups)],
    ]
    lines += [["합계", name, *[str(1000 + index)] * len(groups)] for index, name in enumerate(NAMES)]
    return ("\n".join(",".join(line) for line in lines) + "\n").encode("utf-8")


@pytest.fixture
def upload(tmp_path, monkeypatch):
    monkeypatch.setattr(feature_repository, "DATA_DIR", tmp_path / "feature")
    monkeypatch.setattr(feature_router.service.dataset_service.repository, "data_dir", tmp_path / "seoul")
    client = TestClient(main.app)

    def send(filename: str, body: bytes) -> dict:
        response = client.post("/feature/upload", headers=ORIGIN, files={"file": (filename, body, "application/octet-stream")})
        assert response.status_code == 200
        return response.json()

    return send


def read_csv_rows(path: Path) -> list[list[str]]:
    with open(path, encoding="utf-8-sig", newline="") as file:
        return list(csv.reader(file))


def test_upload_converts_crime(upload, tmp_path):
    result = upload("5대+범죄+발생현황.csv", raw_crime_csv())
    assert result["seoul_dataset"] == {"dataset": "crime", "saved_as": "crime.csv"} and result["seoul_error"] is None
    rows = read_csv_rows(tmp_path / "seoul" / "crime.csv")
    assert rows[0] == ["년도", "시군구", "범죄", "발생건수", "체포수"]
    assert len(rows) == 1 + 25 * 5 and {row[0] for row in rows[1:]} == {"2021"}  # 구별 값이 없는 2013년은 빠짐
    assert rows[1] == ["2021", "00구", "살인", "1", ""]  # 원본 "-"는 빈칸
    assert not list((tmp_path / "seoul").glob("uploading_*"))


def test_upload_converts_population(upload, tmp_path):
    result = upload("등록인구.csv", raw_population_csv("2025"))
    assert result["seoul_dataset"] == {"dataset": "population", "saved_as": "population.csv"}
    rows = read_csv_rows(tmp_path / "seoul" / "population.csv")
    assert rows[0][:4] == ["년도", "시군구", "세대수", "인구수"] and len(rows) == 26
    assert rows[1][:4] == ["2025", "00구", "1000", "1000"]


def test_upload_converts_cctv(upload, tmp_path):
    body = (Path(__file__).parent / "data" / "cctv.xlsx").read_bytes()
    result = upload("CCTV 설치현황.xlsx", body)
    assert result["seoul_dataset"] == {"dataset": "cctv", "saved_as": "cctv.xlsx"}
    assert (tmp_path / "seoul" / "cctv.xlsx").read_bytes() == body


def test_upload_rejects_wrong_year_and_keeps_file(upload, tmp_path):
    seoul = tmp_path / "seoul"
    seoul.mkdir()
    (seoul / "population.csv").write_text("기존 파일", encoding="utf-8")
    for period, reason in (("2024", "2025년 자료"), ("2026 3/4", "연간(년) 자료로 받아 주세요")):
        result = upload("등록인구.csv", raw_population_csv(period))
        assert result["seoul_dataset"] is None
        assert result["seoul_error"].startswith("인구 자료로 보이지만 저장하지 않았어요") and reason in result["seoul_error"]
    assert (seoul / "population.csv").read_text(encoding="utf-8") == "기존 파일"
    assert not list(seoul.glob("uploading_*"))


def test_upload_other_file_is_not_seoul_data(upload, tmp_path):
    result = upload("other.csv", "a,b\n1,2\n".encode("utf-8"))
    assert (result["seoul_dataset"], result["seoul_error"]) == (None, None)
    assert not (tmp_path / "seoul").exists()


# [추가 12/17] 03 Geocoding: 실제 구글을 부르지 않고 가짜 응답으로 확인한다 (네트워크·요금 없음)
def place(address: str, district: str | None, lat: float = 37.5759, lng: float = 126.9844) -> dict:
    components = [{"long_name": district, "types": ["political", "sublocality", "sublocality_level_1"]}] if district else []
    return {"formatted_address": address, "address_components": components, "geometry": {"location": {"lat": lat, "lng": lng}}}


def police_service(data_dir: Path = DATA_DIR) -> PoliceStationInteractor:
    return PoliceStationInteractor(GoogleGeocodingGateway(), SeoulFileRepository(data_dir))


def fake_google(monkeypatch, forward: dict, reverse: dict | None = None) -> list[str]:
    # forward = 경찰서 이름 조회 응답, reverse = 좌표로 구를 다시 찾는 응답 (latlng가 붙은 요청)
    asked = []

    def urlopen(url, timeout):
        asked.append(url)
        body = reverse if "latlng=" in url else forward
        return io.BytesIO(json.dumps(body).encode("utf-8"))

    monkeypatch.setattr("urllib.request.urlopen", urlopen)
    monkeypatch.setenv(GoogleGeocodingGateway.KEY_NAME, "test-key")
    return asked


def test_extract_police_reads_coordinates(monkeypatch, capsys):
    asked = fake_google(monkeypatch, {"status": "OK", "results": [place("대한민국 서울특별시 종로구 율곡로 46", "종로구")]})
    frame = police_service().extract_police()
    assert list(frame.columns) == ["police_station", "address", "latitude", "longitude", "district"]
    assert len(frame) == len(asked) == 25 and frame["police_station"].is_unique
    first = frame.iloc[0]
    assert (first["police_station"], first["latitude"], first["longitude"], first["district"]) == ("서울중부경찰서", 37.5759, 126.9844, "종로구")
    assert "language=ko" in asked[0] and "%EC%84%9C%EC%9A%B8%EC%A4%91%EB%B6%80" in asked[0]  # 주소 자리에 경찰서 이름
    service = police_service()
    print_table(service.TABLE_HEADERS, service.table_rows(frame.to_dict("records")))
    # 터미널 표: 위 테두리·머리글 + (구분선·행) × 25 + 아래 테두리, 구 다음 경찰서 가나다순, 주소는 "대한민국 서울특별시"를 뗌
    printed = capsys.readouterr().out.splitlines()
    cells = lambda text: [cell.strip() for cell in text.split("│")[1:-1]]
    assert len(printed) == 53
    assert cells(printed[1]) == ["구", "경찰서", "위도", "경도", "주소"]
    assert cells(printed[3]) == ["종로구", "서울강남경찰서", "37.5759", "126.9844", "종로구 율곡로 46"]
    # 한글을 두 칸으로 세면 모든 줄의 끝이 맞는다
    width = lambda text: sum(2 if unicodedata.east_asian_width(char) in "WF" else 1 for char in text)
    assert len({width(text) for text in printed}) == 1
    # 실제로 나온 긴 소수는 구글 정밀도로 줄여 보여 준다
    print_table(service.TABLE_HEADERS, service.table_rows([{**frame.iloc[0].to_dict(), "latitude": 37.64200599999999}]))
    assert cells(capsys.readouterr().out.splitlines()[3])[2] == "37.642006"


def test_save_police_writes_table_as_csv(tmp_path):
    # [추가 12/17] 터미널 표와 같은 머리글·순서·값으로 저장한다 (다른 자료처럼 utf-8-sig)
    rows = [
        {"police_station": "서울중부경찰서", "address": "대한민국 서울특별시 중구 퇴계로 67", "latitude": 37.55990389999999, "longitude": 126.9794911, "district": "중구"},
        {"police_station": "서울강남경찰서", "address": "대한민국 서울특별시 강남구 테헤란로114길 11", "latitude": 37.5094352, "longitude": 127.0669578, "district": "강남구"},
    ]
    police_service(tmp_path).save_police(rows)
    assert (tmp_path / "police_station.csv").read_bytes().startswith(b"\xef\xbb\xbf")
    assert (tmp_path / "police_station.csv").read_text(encoding="utf-8-sig").splitlines() == [
        "구,경찰서,위도,경도,주소",
        "강남구,서울강남경찰서,37.5094352,127.0669578,강남구 테헤란로114길 11",
        "중구,서울중부경찰서,37.5599039,126.9794911,중구 퇴계로 67",
    ]


def test_police_csv_has_all_stations():
    # [추가 12/17] 저장된 police_station.csv: 교수님처럼 구마다 경찰서 1곳(25개 구 모두), 좌표는 서울 범위 안
    frame = pd.read_csv(DATA_DIR / "police_station.csv", encoding="utf-8-sig")
    assert list(frame.columns) == PoliceStationInteractor.TABLE_HEADERS
    assert sorted(frame["경찰서"]) == sorted(PoliceStationInteractor.POLICE_STATIONS)
    assert frame["구"].nunique() == len(frame) == 25
    assert frame["위도"].between(37.4, 37.7).all() and frame["경도"].between(126.7, 127.2).all()


def test_extract_police_district_from_components_not_address_text(monkeypatch):
    # 실제로 나온 경우: 주소 글자에 "강북경찰서입구"가 있어도 자치구는 행정구역 항목의 강북구
    fake_google(monkeypatch, {"status": "OK", "results": [place("대한민국 서울특별시 강북구 강북경찰서입구", "강북구")]})
    assert set(police_service().extract_police()["district"]) == {"강북구"}


def test_extract_police_finds_district_by_coordinates(monkeypatch):
    # 실제로 나온 경우: "대한민국 서울특별시 노원경찰서"처럼 주소에 구가 없으면 좌표로 구를 다시 찾는다
    asked = fake_google(
        monkeypatch,
        {"status": "OK", "results": [place("대한민국 서울특별시 노원경찰서", None, 37.6542, 127.0568)]},
        {"status": "OK", "results": [place("대한민국 서울특별시 노원구", "노원구")]},
    )
    frame = police_service().extract_police()
    assert set(frame["district"]) == {"노원구"} and len(asked) == 50
    assert "latlng=37.6542%2C127.0568" in asked[1] and "result_type=sublocality_level_1" in asked[1]


def test_extract_police_stops_with_reason(monkeypatch):
    asked = fake_google(monkeypatch, {"status": "REQUEST_DENIED", "error_message": "This API is not activated"})
    with pytest.raises(ValueError, match="서울중부경찰서 위치를 찾지 못했습니다: REQUEST_DENIED This API is not activated") as error:
        police_service().extract_police()
    assert len(asked) == 1 and "test-key" not in str(error.value)  # 첫 실패에서 멈추고, 키는 메시지에 없음


def test_extract_police_rejects_address_outside_seoul(monkeypatch):
    fake_google(monkeypatch, {"status": "OK", "results": [place("대한민국 경기도 성남시 분당구", "분당구")]})
    with pytest.raises(ValueError, match="주소가 서울이 아닙니다"):
        police_service().extract_police()


def test_extract_police_needs_key(monkeypatch):
    monkeypatch.setattr("dotenv.load_dotenv", lambda *args, **kwargs: None)
    monkeypatch.delenv(GoogleGeocodingGateway.KEY_NAME, raising=False)
    with pytest.raises(ValueError, match="GOOGLE_GEOCODING_API_KEY가 없습니다"):
        police_service().extract_police()
