# [추가 12/16] 피처 작업 업로드 미리보기 테스트. 실제 data 폴더 대신 임시 폴더(tmp_path)에 저장·읽기
# 실행: backend 폴더에서 python -m pytest spokes/launcher/feature/test_feature.py -v
import os

import pytest
from fastapi.testclient import TestClient

import main
from spokes.launcher.feature.adapter.inbound.api.v1.router import feature_router
from spokes.launcher.feature.adapter.outbound.repositories import feature_repository
from spokes.launcher.feature.domain.services.preview_service import PREVIEW_ROWS, column_letter
from spokes.launcher.feature.use_cases.interactors.feature_interactor import PREVIEW_ERROR

ORIGIN = {"Origin": "http://127.0.0.1:5173"}  # 피처 라우터에는 require_frontend가 걸려 있다


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(feature_repository, "DATA_DIR", tmp_path)
    # [추가 12/17] 업로드는 서울 CCTV 자료면 seoul/data에도 저장한다. 실제 폴더 대신 임시 폴더로
    monkeypatch.setattr(feature_router.service.dataset_service.repository, "data_dir", tmp_path / "seoul")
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


# [추가 12/17] 업로드된 파일 목록: 최근에 저장한 파일부터, 이름·크기·저장 시각. 방금 올린 파일이 맨 위에 온다
# Origin 없이 연다 (브라우저는 같은 주소 GET에 Origin을 붙이지 않는다)
def test_list_files(client, tmp_path):
    (tmp_path / "old.csv").write_bytes(b"a,b\n")
    (tmp_path / "middle.xlsx").write_bytes(b"12345")
    os.utime(tmp_path / "old.csv", (1_000_000_000, 1_000_000_000))  # 2001-09-09 01:46:40 UTC
    os.utime(tmp_path / "middle.xlsx", (1_500_000_000, 1_500_000_000))
    client.post("/feature/upload", headers=ORIGIN, files={"file": ("new.csv", b"x", "text/csv")})

    response = client.get("/feature/files")
    assert response.status_code == 200
    files = response.json()
    assert [(item["filename"], item["size"]) for item in files] == [("new.csv", 1), ("middle.xlsx", 5), ("old.csv", 4)]
    assert files[2]["uploaded_at"].startswith("2001-09-09T01:46:40")


def test_list_files_without_folder(client, tmp_path, monkeypatch):
    monkeypatch.setattr(feature_repository, "DATA_DIR", tmp_path / "missing")
    response = client.get("/feature/files")
    assert response.status_code == 200
    assert response.json() == []
