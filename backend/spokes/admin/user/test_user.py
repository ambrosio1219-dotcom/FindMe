# [추가 12/22] 주소록 GET /users 테스트. 실제 Supabase에 묻지 않고, httpx 요청을 가짜 응답으로 받아 무엇을 보내는지 본다
# 실행: backend 폴더에서 python -m pytest spokes/admin/user/test_user.py -v
import httpx
import pytest
from fastapi.testclient import TestClient

import main
import supabase_db

ADMIN = "admin@example.com"
TOKEN = "admin-access-token"
REAL_ASYNC_CLIENT = httpx.AsyncClient

ROW = {"id": 1, "name": "홍길동", "email": "hong@example.com", "team": "1팀", "role": "타로"}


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


# 로그인 안 했거나 관리자가 아니면 Supabase에 묻기 전에 막는다 (이름·이메일이 있는 표)
def test_requires_login(client, supabase):
    assert client.get("/users").status_code == 401
    assert supabase["requests"] == []


def test_requires_admin(client, supabase, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    main.app.dependency_overrides[main.current_user] = lambda: {"email": "someone@example.com"}
    client.cookies.set("naebiseo_access", "member-token")
    assert client.get("/users").status_code == 403
    assert supabase["requests"] == []


def test_list_uses_admin_token_and_needed_columns(client, admin, supabase):
    second = {**ROW, "id": 2, "name": "김철수"}
    # 표에 칸이 더 있어도(password_hash 등) 응답에는 나오지 않는다
    supabase["reply"] = (200, [{**ROW, "password_hash": "secret-hash", "last_login_at": "2026-12-22T00:00:00Z"}, second])
    response = client.get("/users")

    assert response.status_code == 200
    assert response.json() == {"users": [ROW, second]}
    assert "secret-hash" not in response.text
    assert len(supabase["requests"]) == 1
    request = supabase["requests"][0]
    assert request.method == "GET"
    assert request.url.host == "test.supabase.co"
    assert request.url.path == "/rest/v1/users"
    assert request.headers["Authorization"] == f"Bearer {TOKEN}"  # 관리자 본인 토큰 → 접근 규칙(RLS) 적용
    assert request.url.params["select"] == "id,name,email,team,role"
    assert request.url.params["order"] == "id.asc"


@pytest.mark.parametrize(("status", "expected"), [(401, 401), (403, 403), (400, 502), (404, 502), (503, 502), (429, 429)])
def test_supabase_errors(client, admin, supabase, status, expected):
    supabase["reply"] = (status, {"message": "내부 오류 내용"})
    response = client.get("/users")
    assert response.status_code == expected
    assert "내부 오류 내용" not in response.text  # Supabase 오류 원문은 넘기지 않음


def test_supabase_unreachable(client, admin, supabase):
    supabase["unreachable"] = True
    assert client.get("/users").status_code == 502
