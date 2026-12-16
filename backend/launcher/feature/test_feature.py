# [추가 12/16] 피처 작업 업로드 미리보기 테스트. 실제 data 폴더 대신 임시 폴더(tmp_path)에 저장·읽기
# 실행: backend 폴더에서 python -m pytest launcher/feature/test_feature.py -v
import pytest
from fastapi.testclient import TestClient

import main
from launcher.feature.service import feature_service
from launcher.feature.service.feature_service import PREVIEW_ERROR, PREVIEW_ROWS, column_letter

ORIGIN = {"Origin": "http://127.0.0.1:5173"}  # 피처 라우터에는 require_frontend가 걸려 있다


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(feature_service, "DATA_DIR", tmp_path)
    return TestClient(main.app)


def test_column_letter():
    assert [column_letter(index) for index in (0, 25, 26, 51, 701, 702)] == ["A", "Z", "AA", "AZ", "ZZ", "AAA"]


# 한글 윈도우 엑셀이 저장한 CSV(CP949): 한글이 깨지지 않고, 빈 칸은 None, 100행까지만 보낸다
def test_csv_preview_cp949(client, tmp_path):
    lines = ["자치구,소계,비고"] + [f"{index}구,{index * 10}," for index in range(1, 151)]
    body = ("\n".join(lines) + "\n").encode("cp949")
    response = client.post("/feature/upload", headers=ORIGIN, files={"file": ("cctv.csv", body, "text/csv")})
    assert response.status_code == 200
    result = response.json()
    assert (tmp_path / "cctv.csv").read_bytes() == body  # 원본 그대로 저장
    preview = result["preview"]
    assert result["preview_error"] is None
    assert (preview["row_count"], preview["column_count"], preview["sheet_name"]) == (151, 3, None)
    assert preview["columns"] == ["A", "B", "C"]
    assert len(preview["rows"]) == PREVIEW_ROWS
    assert preview["rows"][0] == ["자치구", "소계", "비고"]
    assert preview["rows"][1] == ["1구", "10", None]


# 확장자는 xlsx인데 내용이 엑셀이 아니면: 저장은 하고, 미리보기 대신 안내 문구 (내부 오류 원문은 보내지 않음)
def test_broken_excel(client, tmp_path):
    response = client.post("/feature/upload", headers=ORIGIN, files={"file": ("broken.xlsx", b"not excel", "application/octet-stream")})
    assert response.status_code == 200
    assert response.json()["preview"] is None
    assert response.json()["preview_error"] == PREVIEW_ERROR
    assert (tmp_path / "broken.xlsx").exists()


def test_rejects_other_extension(client, tmp_path):
    response = client.post("/feature/upload", headers=ORIGIN, files={"file": ("memo.txt", b"a,b", "text/plain")})
    assert response.status_code == 400
    assert not (tmp_path / "memo.txt").exists()
