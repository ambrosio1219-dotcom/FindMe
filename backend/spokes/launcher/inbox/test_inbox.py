# [추가 12/18] 관리자 메일함 /inbox/... 테스트. 실제 Resend에 묻지 않고, httpx 요청을 가짜 응답으로 받아 무엇을 보내는지 본다
# 실행: backend 폴더에서 python -m pytest spokes/launcher/inbox/test_inbox.py -v
import json

import httpx
import pytest
from fastapi.testclient import TestClient

import main
from spokes.launcher.inbox.adapter.outbound.gateway import resend_inbox_gateway
from spokes.launcher.inbox.domain.constants.inbox_address import INBOX_ADDRESS
from spokes.launcher.inbox.domain.services.thread_service import html_to_text

ORIGIN = {"Origin": "http://127.0.0.1:5173"}  # POST 라우터에는 require_frontend가 걸려 있다
ADMIN = "admin@example.com"
THREAD = "4d8e2a1c-9b3f-4c6d-8a21-3e5f7c9c0d12"
FIRST = "5b1a9f47-2c8d-4e6f-9a03-1d2e3f4a5b60"
SECOND = "6a0c8e58-3d9e-4f7a-8b14-2e3f4a5b6c71"
DRAFT = "c3a1e8b4-2d5f-4a7c-9e10-6b8d7f5a4c32"
INBOX_PATH = f"/inboxes/{INBOX_ADDRESS}"
REAL_ASYNC_CLIENT = httpx.AsyncClient

THREADS = {"object": "list", "has_more": False, "data": [{
    "id": THREAD, "subject": "문의드립니다", "from": "Ada <ada@example.org>", "to": ["findme@paulrs.com"],
    "cc": [], "bcc": [], "labels": [{"id": "x", "name": "Urgent", "color": "#E93D82"}],
    "email_count": 2, "has_attachment": True, "has_draft": False, "read": False,
    "received_at": "2026-12-18T05:00:00.000Z", "folder": "inbox",
}]}

# 일부러 최신 메일을 먼저 둔다 (백엔드가 오래된 메일부터로 정렬하는지 본다)
EMAILS = {"object": "list", "has_more": False, "data": [
    {"id": SECOND, "direction": "inbound", "from": "Ada <ada@example.org>", "to": ["findme@paulrs.com"],
     "cc": [], "bcc": [], "reply_to": ["ada.reply@example.org"], "subject": "Re: 문의드립니다", "message_id": "<2>",
     "html": "<html><head><style>p{color:red}</style></head><body><p>두 번째</p><script>alert(1)</script><p>메일</p></body></html>",
     "text": None, "attachments": [{"id": "a", "filename": "receipt.pdf", "size": 20841}], "read": False,
     "received_at": "2026-12-18T05:00:00.000Z"},
    {"id": FIRST, "direction": "outbound", "from": "FindMe <findme@paulrs.com>", "to": ["ada@example.org"],
     "cc": [], "bcc": [], "reply_to": [], "subject": "문의드립니다", "message_id": "<1>",
     "html": "<p>무시</p>", "text": "첫 번째 메일", "attachments": [], "read": True,
     "received_at": "2026-12-18T04:00:00.000Z"},
]}


@pytest.fixture
def client():
    yield TestClient(main.app)
    main.app.dependency_overrides.clear()


# 로그인한 관리자로 바꾼다 (Supabase에 묻지 않음)
@pytest.fixture
def admin(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    main.app.dependency_overrides[main.current_user] = lambda: {"email": ADMIN}


# Resend 대신 요청을 기록하고, routes[(메서드, 경로)]로 답한다. 없으면 200 {}. unreachable이면 연결 실패
@pytest.fixture
def resend(monkeypatch):
    state = {"requests": [], "routes": {}, "unreachable": False}

    def handler(request: httpx.Request) -> httpx.Response:
        state["requests"].append(request)
        if state["unreachable"]:
            raise httpx.ConnectError("연결 실패", request=request)
        status, body = state["routes"].get((request.method, request.url.path), (200, {}))
        return httpx.Response(status, json=body)

    monkeypatch.setenv("RESEND_INBOX_API_KEY", "test-inbox-key")
    monkeypatch.setattr(
        resend_inbox_gateway.httpx, "AsyncClient",
        lambda **kwargs: REAL_ASYNC_CLIENT(transport=httpx.MockTransport(handler), **kwargs),
    )
    return state


def only_request(resend) -> httpx.Request:
    assert len(resend["requests"]) == 1
    request = resend["requests"][0]
    assert request.url.host == "api.resend.com"
    assert request.headers["Authorization"] == "Bearer test-inbox-key"
    return request


# 목록: 받은 대화와 보낸 대화를 최근 50개 묻고, 화면에 필요한 필드만 영어 snake_case로 돌려준다 (라벨·참조 등은 버림)
def test_list_threads(client, admin, resend):
    resend["routes"][("GET", f"{INBOX_PATH}/threads")] = (200, THREADS)
    response = client.get("/inbox/threads")  # GET은 Origin 없이도 된다 (브라우저가 붙이지 않음)
    assert response.status_code == 200
    request = only_request(resend)
    assert request.url.path == f"{INBOX_PATH}/threads"
    assert request.url.params["folders"] == "inbox,sent"
    assert request.url.params["limit"] == "50"
    assert response.json() == {"address": INBOX_ADDRESS, "threads": [{
        "id": THREAD, "subject": "문의드립니다", "sender": "Ada <ada@example.org>", "recipients": ["findme@paulrs.com"],
        "email_count": 2, "has_attachment": True, "read": False,
        "received_at": "2026-12-18T05:00:00.000Z", "folder": "inbox",
    }]}


# 대화 읽기: 오래된 메일부터, HTML만 있으면 태그·스크립트를 지운 글자로, 답장은 마지막 메일의 회신 주소로
def test_get_thread(client, admin, resend):
    resend["routes"][("GET", f"{INBOX_PATH}/threads/{THREAD}/emails")] = (200, EMAILS)
    response = client.get(f"/inbox/threads/{THREAD}")
    assert response.status_code == 200
    assert only_request(resend).url.params["limit"] == "100"
    data = response.json()
    assert [email["id"] for email in data["emails"]] == [FIRST, SECOND]
    assert data["subject"] == "문의드립니다"
    assert data["emails"][0]["body"] == "첫 번째 메일"  # 글자 본문이 있으면 그것을 쓴다
    assert data["emails"][1]["body"] == "두 번째\n\n메일"
    assert data["emails"][1]["attachments"] == [{"filename": "receipt.pdf", "size": 20841}]
    assert data["reply_email_id"] == SECOND
    assert data["reply_recipients"] == ["ada.reply@example.org"]
    assert "html" not in data["emails"][1] and "message_id" not in data["emails"][1]


# 마지막 메일이 이 받은편지함이 보낸 메일이면, 답장은 그 메일의 받는 사람에게 간다 / 회신 주소가 없으면 보낸 사람에게
def test_reply_recipients_rules(client, admin, resend):
    outbound_last = {**EMAILS, "data": [EMAILS["data"][1]]}
    resend["routes"][("GET", f"{INBOX_PATH}/threads/{THREAD}/emails")] = (200, outbound_last)
    assert client.get(f"/inbox/threads/{THREAD}").json()["reply_recipients"] == ["ada@example.org"]
    no_reply_to = {**EMAILS, "data": [{**EMAILS["data"][0], "reply_to": []}]}
    resend["routes"][("GET", f"{INBOX_PATH}/threads/{THREAD}/emails")] = (200, no_reply_to)
    assert client.get(f"/inbox/threads/{THREAD}").json()["reply_recipients"] == ["Ada <ada@example.org>"]


def test_html_to_text_keeps_paragraphs_only():
    assert html_to_text("<div>안녕<br>하세요</div><style>x</style><p>끝</p>") == "안녕\n하세요\n\n끝"


def test_mark_read(client, admin, resend):
    response = client.post(f"/inbox/threads/{THREAD}/read", headers=ORIGIN)
    assert response.status_code == 200
    assert response.json() == {"read": True}
    request = only_request(resend)
    assert (request.method, request.url.path) == ("PATCH", f"{INBOX_PATH}/threads/{THREAD}")
    assert json.loads(request.content) == {"read": True}


def test_reply(client, admin, resend):
    response = client.post(f"/inbox/threads/{THREAD}/reply", headers=ORIGIN, json={"email_id": SECOND, "text": "  답장입니다  "})
    assert response.status_code == 200
    assert response.json() == {"sent": True}
    request = only_request(resend)
    assert (request.method, request.url.path) == ("POST", f"{INBOX_PATH}/threads/{THREAD}/emails/{SECOND}/reply")
    assert json.loads(request.content) == {"text": "답장입니다"}


# 새 메일: 받은편지함에 초안을 만든 뒤 그 초안을 보낸다 (보낸 메일도 메일함 대화로 남게)
def test_compose(client, admin, resend):
    resend["routes"][("POST", f"{INBOX_PATH}/drafts")] = (200, {"object": "inbox_draft", "id": DRAFT})
    body = {"to": "user@example.com", "subject": "안내드립니다", "text": "내용"}
    response = client.post("/inbox/send", headers=ORIGIN, json=body)
    assert response.status_code == 200
    assert response.json() == {"sent": True}
    create, send = resend["requests"]
    assert (create.method, create.url.path) == ("POST", f"{INBOX_PATH}/drafts")
    assert json.loads(create.content) == {"to": ["user@example.com"], "subject": "안내드립니다", "text": "내용"}
    assert (send.method, send.url.path) == ("POST", f"{INBOX_PATH}/drafts/{DRAFT}/send")
    assert send.content == b""


# 관리자가 아니면 403, 로그인 안 했으면 401 — 둘 다 Resend에 묻지 않는다
def test_not_admin_is_forbidden(client, monkeypatch, resend):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    main.app.dependency_overrides[main.current_user] = lambda: {"email": "someone@example.com"}
    assert client.get("/inbox/threads").status_code == 403
    assert client.post(f"/inbox/threads/{THREAD}/reply", headers=ORIGIN, json={"email_id": SECOND, "text": "x"}).status_code == 403
    assert resend["requests"] == []


def test_not_logged_in(client, resend):
    assert client.get("/inbox/threads").status_code == 401
    assert client.post("/inbox/send", headers=ORIGIN, json={"to": "a@b.co", "subject": "s", "text": "t"}).status_code == 401
    assert resend["requests"] == []


# 상태를 바꾸는 POST는 관리자여도 우리 화면(Origin)에서 온 요청만
@pytest.mark.parametrize("headers", [{}, {"Origin": "https://evil.example"}])
def test_post_needs_frontend_origin(client, admin, resend, headers):
    assert client.post(f"/inbox/threads/{THREAD}/read", headers=headers).status_code == 403
    assert client.post("/inbox/send", headers=headers, json={"to": "a@b.co", "subject": "s", "text": "t"}).status_code == 403
    assert resend["requests"] == []


# 대화·메일 ID는 UUID 모양만: 다른 값으로 Resend 주소를 만들지 못하게
@pytest.mark.parametrize("thread_id", ["abc", "..", f"{THREAD}x"])
def test_invalid_thread_id(client, admin, resend, thread_id):
    assert client.get(f"/inbox/threads/{thread_id}").status_code in (404, 422)
    assert client.post(f"/inbox/threads/{thread_id}/read", headers=ORIGIN).status_code in (404, 422)
    assert resend["requests"] == []


@pytest.mark.parametrize("body", [
    {"to": "not-an-email", "subject": "s", "text": "t"},
    {"to": "a@b.co\nBcc: x@y.z", "subject": "s", "text": "t"},
    {"to": "a@b.co", "subject": "줄\n바꿈", "text": "t"},
    {"to": "a@b.co", "subject": "   ", "text": "t"},
    {"to": "a@b.co", "subject": "s", "text": "   "},
    {"to": "a@b.co", "subject": "s", "text": "x" * 20001},
    {"to": "a@b.co", "subject": "s"},
])
def test_invalid_compose(client, admin, resend, body):
    assert client.post("/inbox/send", headers=ORIGIN, json=body).status_code == 422
    assert resend["requests"] == []


@pytest.mark.parametrize("body", [{"email_id": "abc", "text": "t"}, {"email_id": SECOND, "text": ""}, {"text": "t"}])
def test_invalid_reply(client, admin, resend, body):
    assert client.post(f"/inbox/threads/{THREAD}/reply", headers=ORIGIN, json=body).status_code == 422
    assert resend["requests"] == []


# 키가 없으면 503, 화면 문구에 환경 변수 이름을 내보내지 않는다
def test_missing_key(client, admin, resend, monkeypatch):
    monkeypatch.delenv("RESEND_INBOX_API_KEY")
    response = client.get("/inbox/threads")
    assert response.status_code == 503
    assert "RESEND" not in response.json()["detail"]
    assert resend["requests"] == []


# Resend 거절: 키 권한 문제(401·403)와 받은편지함 없음(목록 404)은 503, 그 밖은 502, 대화 없음은 404. 거절 이유는 화면에 보내지 않는다
@pytest.mark.parametrize("status, path, expected", [
    (401, f"{INBOX_PATH}/threads", 503),
    (403, f"{INBOX_PATH}/threads", 503),
    (404, f"{INBOX_PATH}/threads", 503),
    (500, f"{INBOX_PATH}/threads", 502),
    (404, f"{INBOX_PATH}/threads/{THREAD}/emails", 404),
])
def test_resend_errors(client, admin, resend, status, path, expected):
    resend["routes"][("GET", path)] = (status, {"message": "secret reason from resend"})
    url = "/inbox/threads" if path.endswith("/threads") else f"/inbox/threads/{THREAD}"
    response = client.get(url)
    assert response.status_code == expected
    assert "secret" not in response.text


def test_resend_unreachable(client, admin, resend):
    resend["unreachable"] = True
    response = client.post("/inbox/send", headers=ORIGIN, json={"to": "a@b.co", "subject": "s", "text": "t"})
    assert response.status_code == 502
