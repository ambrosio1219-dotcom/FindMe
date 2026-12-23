# [추가 12/23] 라운지·작업장 접속 /workshop/... 테스트. 실제 Supabase에 묻지 않고, httpx 요청을 가짜 응답으로 받아 무엇을 보내는지 본다
# 실행: backend 폴더에서 python -m pytest spokes/workspace/workshop/test_workshop.py -v
import json
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient

import main
import supabase_db

ADMIN = "admin@example.com"
TOKEN = "member-access-token"
ORIGIN = {"Origin": "http://127.0.0.1:5173"}
REAL_ASYNC_CLIENT = httpx.AsyncClient

MEMBER = {"user_id": 12, "name": "홍길동"}
PRESENT = [{"user_id": 9, "name": "김철수", "place": "lounge", "stack": None}, {**MEMBER, "place": "workshop", "stack": "fastapi"}]


@pytest.fixture
def client():
    test_client = TestClient(main.app)
    yield test_client
    main.app.dependency_overrides.clear()


# 로그인한 사람으로 바꾼다. 이메일에 대문자를 섞어 소문자로 찾는지도 같이 본다
@pytest.fixture
def member(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    main.app.dependency_overrides[main.current_user] = lambda: {"email": "Member@Example.com"}
    client.cookies.set("naebiseo_access", TOKEN)


# Supabase 대신 요청을 기록하고 표마다 정한 줄로 답한다. status를 바꾸면 모든 요청이 그 상태로 실패
@pytest.fixture
def supabase(monkeypatch):
    state = {"requests": [], "members": [MEMBER], "present": PRESENT, "status": 200, "unreachable": False}

    def handler(request: httpx.Request) -> httpx.Response:
        state["requests"].append(request)
        if state["unreachable"]:
            raise httpx.ConnectError("연결 실패", request=request)
        if state["status"] != 200:
            return httpx.Response(state["status"], json={"message": "내부 오류 내용"})
        if request.method != "GET":
            return httpx.Response(204)
        return httpx.Response(200, json=state["members" if request.url.path.endswith("/workshop_members") else "present"])

    monkeypatch.setenv("SUPABASE_URL", "https://test.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
    monkeypatch.setattr(
        supabase_db.httpx, "AsyncClient",
        lambda **kwargs: REAL_ASYNC_CLIENT(transport=httpx.MockTransport(handler), **kwargs),
    )
    return state


def enter(client, body, headers=ORIGIN):
    return client.post("/workshop/presence", json=body, headers=headers)


# 로그인 안 했으면 Supabase에 묻기 전에 막는다
def test_requires_login(client, supabase):
    assert client.get("/workshop/me").status_code == 401
    assert client.get("/workshop/presence").status_code == 401
    assert enter(client, {"place": "lounge"}).status_code == 401
    assert client.post("/workshop/leave", headers=ORIGIN).status_code == 401
    assert supabase["requests"] == []


# 상태를 바꾸는 POST는 우리 화면에서 온 요청만 받는다
def test_posts_require_frontend(client, member, supabase):
    assert enter(client, {"place": "lounge"}, headers={}).status_code == 403
    assert client.post("/workshop/leave").status_code == 403
    assert supabase["requests"] == []


def test_me_returns_member_id_with_own_token(client, member, supabase):
    response = client.get("/workshop/me")
    assert response.status_code == 200
    assert response.json() == {"member_id": 12}
    request = supabase["requests"][0]
    assert request.url.path == "/rest/v1/workshop_members"
    assert request.headers["Authorization"] == f"Bearer {TOKEN}"  # 본인 토큰 → 접근 규칙(RLS) 적용
    assert request.url.params["login_email"] == "eq.member@example.com"


# 일반 사용자: 팀원이 아니라고 알려 주고(메뉴 숨김용), 들어오려 하면 막는다. 접속 표에는 아무것도 쓰거나 읽지 않는다
def test_non_member_is_kept_out(client, member, supabase):
    supabase["members"] = []
    assert client.get("/workshop/me").json() == {"member_id": None}
    response = enter(client, {"place": "lounge"})
    assert response.status_code == 403
    assert "홍길동" not in response.text
    assert client.post("/workshop/leave", headers=ORIGIN).status_code == 403
    assert all(request.url.path.endswith("/workshop_members") for request in supabase["requests"])


def test_enter_saves_own_row_and_returns_present_members(client, member, supabase):
    before = datetime.now(UTC)
    response = enter(client, {"place": "workshop", "stack": "fastapi"})

    assert response.status_code == 200
    assert response.json() == {"members": [
        {"member_id": 9, "name": "김철수", "place": "lounge", "stack": None},
        {"member_id": 12, "name": "홍길동", "place": "workshop", "stack": "fastapi"},
    ]}
    _, save, read = supabase["requests"]
    assert (save.method, save.url.path) == ("POST", "/rest/v1/workshop_presence")
    assert save.url.params["on_conflict"] == "user_id"
    assert save.headers["Prefer"] == "resolution=merge-duplicates"
    assert save.headers["Authorization"] == f"Bearer {TOKEN}"
    row = json.loads(save.content)
    assert {key: row[key] for key in ("user_id", "name", "place", "stack")} == {**MEMBER, "place": "workshop", "stack": "fastapi"}
    assert datetime.fromisoformat(row["last_seen_at"]) >= before
    # 소식이 끊긴 지 75초가 넘은 사람은 빼고 읽는다
    since = datetime.fromisoformat(read.url.params["last_seen_at"].removeprefix("gt."))
    assert timedelta(seconds=74) < datetime.now(UTC) - since < timedelta(seconds=80)


# 스택 없이 작업장에 들어오거나, 목록에 없는 스택·장소면 저장하기 전에 막는다
@pytest.mark.parametrize("body", [
    {"place": "workshop"}, {"place": "workshop", "stack": None}, {"place": "lounge", "stack": "cobol"}, {"place": "kitchen"}, {},
])
def test_wrong_presence_is_rejected(client, member, supabase, body):
    assert enter(client, body).status_code == 422
    assert supabase["requests"] == []


def test_leave_deletes_only_own_row(client, member, supabase):
    response = client.post("/workshop/leave", headers=ORIGIN)
    assert response.json() == {"ok": True}
    request = supabase["requests"][-1]
    assert (request.method, request.url.path) == ("DELETE", "/rest/v1/workshop_presence")
    assert request.url.params["user_id"] == "eq.12"


# 관리자 사무실용 목록은 관리자만
def test_presence_list_is_admin_only(client, member, supabase):
    assert client.get("/workshop/presence").status_code == 403
    assert supabase["requests"] == []
    main.app.dependency_overrides[main.current_user] = lambda: {"email": ADMIN}
    response = client.get("/workshop/presence")
    assert response.status_code == 200
    assert [item["member_id"] for item in response.json()["members"]] == [9, 12]


@pytest.mark.parametrize(("status", "expected"), [(401, 401), (403, 502), (404, 502), (503, 502), (429, 429)])
def test_supabase_errors(client, member, supabase, status, expected):
    supabase["status"] = status
    for response in (client.get("/workshop/me"), enter(client, {"place": "lounge"})):
        assert response.status_code == expected
        assert "내부 오류 내용" not in response.text  # Supabase 오류 원문은 넘기지 않음


def test_supabase_unreachable(client, member, supabase):
    supabase["unreachable"] = True
    assert client.get("/workshop/me").status_code == 502
