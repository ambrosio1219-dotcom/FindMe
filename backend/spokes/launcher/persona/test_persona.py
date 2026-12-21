# [추가 12/21] 페르소나 관리 /personas 테스트. 실제 Supabase에 묻지 않고, httpx 요청을 가짜 응답으로 받아 무엇을 보내는지 본다
# 실행: backend 폴더에서 python -m pytest spokes/launcher/persona/test_persona.py -v
import json

import httpx
import pytest
from fastapi.testclient import TestClient

import main
import supabase_db

ORIGIN = {"Origin": "http://127.0.0.1:5173"}  # POST 라우터에는 require_frontend가 걸려 있다
ADMIN = "admin@example.com"
TOKEN = "admin-access-token"
PERSONA_ID = "7f3c2a10-5b6d-4e8f-9a01-2b3c4d5e6f70"
REAL_ASYNC_CLIENT = httpx.AsyncClient

ROW = {
    "id": PERSONA_ID, "name": "해담", "service": "saju", "tone": "차분한 존댓말",
    "introduction": "쉬운 말로 풀어 드려요.", "is_public": True,
}
BODY = {"name": "  달빛  ", "service": "compatibility", "tone": " 부드러운 존댓말 ", "introduction": "", "is_public": True}


@pytest.fixture
def client():
    test_client = TestClient(main.app)
    yield test_client
    main.app.dependency_overrides.clear()


# 로그인한 관리자로 바꾼다 (Supabase 인증에 묻지 않음). 쿠키에는 관리자 토큰을 넣어 DB 호출에 그대로 쓰이는지 본다
@pytest.fixture
def admin(monkeypatch, client):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    main.app.dependency_overrides[main.current_user] = lambda: {"email": ADMIN}
    client.cookies.set("naebiseo_access", TOKEN)


# Supabase 대신 요청을 기록하고 reply = (상태 코드, 본문)으로 답한다. unreachable이면 연결 실패
@pytest.fixture
def supabase(monkeypatch):
    state = {"requests": [], "reply": (200, [ROW]), "unreachable": False}

    def handler(request: httpx.Request) -> httpx.Response:
        state["requests"].append(request)
        if state["unreachable"]:
            raise httpx.ConnectError("연결 실패", request=request)
        status, body = state["reply"]
        return httpx.Response(status, json=body)

    monkeypatch.setenv("SUPABASE_URL", "https://test.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
    monkeypatch.setattr(
        supabase_db.httpx, "AsyncClient",
        lambda **kwargs: REAL_ASYNC_CLIENT(transport=httpx.MockTransport(handler), **kwargs),
    )
    return state


def only_request(supabase) -> httpx.Request:
    assert len(supabase["requests"]) == 1
    request = supabase["requests"][0]
    assert request.url.host == "test.supabase.co"
    assert request.url.path == "/rest/v1/personas"
    assert request.headers["apikey"] == "test-publishable-key"
    assert request.headers["Authorization"] == f"Bearer {TOKEN}"  # 관리자 본인 토큰 → 접근 규칙(RLS) 적용
    return request


# 로그인 안 했거나 관리자가 아니면 Supabase에 묻기 전에 막는다
def test_requires_login(client, supabase):
    assert client.get("/personas").status_code == 401
    assert supabase["requests"] == []


def test_requires_admin(client, supabase, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    main.app.dependency_overrides[main.current_user] = lambda: {"email": "someone@example.com"}
    assert client.get("/personas").status_code == 403
    assert client.post("/personas", json=BODY, headers=ORIGIN).status_code == 403
    assert supabase["requests"] == []


def test_list_selects_only_needed_columns(client, admin, supabase):
    supabase["reply"] = (200, [{**ROW, "created_at": "2026-12-21T00:00:00Z"}])
    response = client.get("/personas")

    assert response.status_code == 200
    assert response.json() == {"personas": [ROW]}  # created_at 같은 표의 다른 칸은 내보내지 않음
    request = only_request(supabase)
    assert request.method == "GET"
    assert request.url.params["select"] == "id,name,service,tone,introduction,is_public"
    assert request.url.params["order"] == "created_at.asc"


def test_create_trims_and_returns_row(client, admin, supabase):
    supabase["reply"] = (201, [{**ROW, "name": "달빛", "service": "compatibility"}])
    response = client.post("/personas", json=BODY, headers=ORIGIN)

    assert response.status_code == 200
    assert response.json()["name"] == "달빛"
    request = only_request(supabase)
    assert request.method == "POST"
    assert request.headers["Prefer"] == "return=representation"
    assert json.loads(request.content) == {
        "name": "달빛", "service": "compatibility", "tone": "부드러운 존댓말", "introduction": "", "is_public": True,
    }


def test_create_needs_frontend_origin(client, admin, supabase):
    assert client.post("/personas", json=BODY).status_code == 403
    assert supabase["requests"] == []


@pytest.mark.parametrize("change", [
    {"name": "   "},  # 공백만
    {"name": "가" * 31},
    {"service": "astrology"},
    {"tone": "가" * 51},
    {"introduction": "가" * 301},
])
def test_create_rejects_bad_input(client, admin, supabase, change):
    assert client.post("/personas", json={**BODY, **change}, headers=ORIGIN).status_code == 422
    assert supabase["requests"] == []


def test_update_targets_one_id(client, admin, supabase):
    response = client.post(f"/personas/{PERSONA_ID}", json=BODY, headers=ORIGIN)

    assert response.status_code == 200
    request = only_request(supabase)
    assert request.method == "PATCH"
    assert request.url.params["id"] == f"eq.{PERSONA_ID}"


def test_update_missing_is_404(client, admin, supabase):
    supabase["reply"] = (200, [])
    assert client.post(f"/personas/{PERSONA_ID}", json=BODY, headers=ORIGIN).status_code == 404


def test_update_rejects_bad_id(client, admin, supabase):
    # 번호 모양이 아니면 Supabase 조건(id=eq....)을 만들지 않는다
    assert client.post("/personas/1,name.eq.x", json=BODY, headers=ORIGIN).status_code == 422
    assert supabase["requests"] == []


@pytest.mark.parametrize(("status", "expected"), [(401, 401), (403, 403), (400, 502), (404, 502), (503, 502), (429, 429)])
def test_supabase_errors(client, admin, supabase, status, expected):
    supabase["reply"] = (status, {"message": "내부 오류 내용"})
    response = client.get("/personas")
    assert response.status_code == expected
    assert "내부 오류 내용" not in response.text  # Supabase 오류 원문은 넘기지 않음


def test_supabase_unreachable(client, admin, supabase):
    supabase["unreachable"] = True
    assert client.get("/personas").status_code == 502


def test_missing_supabase_settings(client, admin, supabase, monkeypatch):
    monkeypatch.delenv("SUPABASE_URL")
    assert client.get("/personas").status_code == 503
    assert supabase["requests"] == []


# [추가 12/21] 손님 페이지용 공개 조회 GET /personas/public
PUBLIC_ROW = {"id": PERSONA_ID, "name": "해담", "tone": "차분한 존댓말", "introduction": "쉬운 말로 풀어 드려요."}


def test_public_list_needs_no_login(client, supabase):
    supabase["reply"] = (200, [{**PUBLIC_ROW, "is_public": True, "service": "saju"}])
    response = client.get("/personas/public", params={"service": "saju"})  # 로그인·Origin 없음

    assert response.status_code == 200
    assert response.json() == {"personas": [PUBLIC_ROW]}  # 관리용 칸(공개 여부·맡을 페이지)은 내보내지 않음
    assert len(supabase["requests"]) == 1
    request = supabase["requests"][0]
    assert request.method == "GET"
    assert request.url.path == "/rest/v1/personas"
    assert "Authorization" not in request.headers  # 토큰 없이 → Supabase anon 역할(공개 줄만)
    assert request.url.params["select"] == "id,name,tone,introduction"
    assert request.url.params["service"] == "eq.saju"
    assert request.url.params["is_public"] == "eq.true"


def test_public_list_ignores_admin_token(client, admin, supabase):
    # 관리자로 로그인해 있어도 손님 페이지 조회는 관리자 토큰을 쓰지 않는다 (비공개가 섞이지 않게)
    supabase["reply"] = (200, [PUBLIC_ROW])
    assert client.get("/personas/public", params={"service": "saju"}).status_code == 200
    assert "Authorization" not in supabase["requests"][0].headers


@pytest.mark.parametrize("params", [{}, {"service": "astrology"}, {"service": "saju,tarot"}])
def test_public_list_rejects_bad_service(client, supabase, params):
    assert client.get("/personas/public", params=params).status_code == 422
    assert supabase["requests"] == []
