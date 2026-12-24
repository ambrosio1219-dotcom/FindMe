# [추가 12/18] 메일 보내기 POST /send-email(main.py) 테스트. 실제 Resend로 보내지 않고, httpx 요청을 가짜 응답으로 받아 무엇을 보내는지 본다
# 실행: backend 폴더에서 python -m pytest spokes/guest/mail/test_mail.py -v
import base64
import json

import httpx
import pytest
from fastapi.testclient import TestClient

import main
import rate_limit
from spokes.guest.mail.adapter.outbound.gateway import resend_mail_gateway
from spokes.guest.mail.adapter.outbound.gateway.resend_mail_gateway import MAIL_FROM, RESEND_URL
from spokes.guest.mail.use_cases.interactors.mail_interactor import MAIL_LIMIT, MAIL_TO, MAX_TOTAL_BYTES

ORIGIN = {"Origin": "http://127.0.0.1:5173"}  # 메일 라우터에는 require_frontend가 걸려 있다
FORM = {"reply_to": "user@example.com", "message": "안녕하세요. 문의드립니다."}
REAL_ASYNC_CLIENT = httpx.AsyncClient


@pytest.fixture
def client():
    MAIL_LIMIT.used.clear()  # [추가 12/23] 횟수 제한은 테스트마다 0부터 센다
    return TestClient(main.app)


# Resend 대신 요청을 기록하고, status(기본 200)로 답하거나 unreachable이면 연결 실패를 낸다
@pytest.fixture
def resend(monkeypatch):
    state = {"requests": [], "status": 200, "unreachable": False}

    def handler(request: httpx.Request) -> httpx.Response:
        state["requests"].append(request)
        if state["unreachable"]:
            raise httpx.ConnectError("연결 실패", request=request)
        if state["status"] == 200:
            return httpx.Response(200, json={"id": "test-id"})
        return httpx.Response(state["status"], json={"message": "The paulrs.com domain is not verified."})

    monkeypatch.setenv("RESEND_API_KEY", "test-key")
    monkeypatch.setenv("ADMIN_EMAIL", "admin@example.com")  # [추가 12/21] 문의 사본을 받는 관리자 Gmail 자리
    monkeypatch.setattr(
        resend_mail_gateway.httpx, "AsyncClient",
        lambda **kwargs: REAL_ASYNC_CLIENT(transport=httpx.MockTransport(handler), **kwargs),
    )
    return state


def sent_payload(resend) -> dict:
    assert len(resend["requests"]) == 1
    request = resend["requests"][0]
    assert str(request.url) == RESEND_URL
    assert request.headers["Authorization"] == "Bearer test-key"
    return json.loads(request.content)


# 글만 보내기: 받는 주소·보내는 주소·답장 주소·제목·내용이 정해진 대로, 첨부 항목은 없음
def test_send_text_only(client, resend):
    response = client.post("/send-email", headers=ORIGIN, data=FORM)
    assert response.status_code == 200
    assert response.json() == {"sent": True}
    payload = sent_payload(resend)
    assert payload["from"] == MAIL_FROM
    assert payload["to"] == [MAIL_TO, "admin@example.com"]  # [수정 12/21] 사이트 메일함 + 관리자 Gmail
    assert payload["reply_to"] == "user@example.com"
    assert "user@example.com" in payload["subject"]
    assert FORM["message"] in payload["text"]
    assert "attachments" not in payload


# [추가 12/21] ADMIN_EMAIL이 비어 있으면 사이트 메일함(findme@)에만 보낸다
def test_send_without_admin_email(client, resend, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", " ")
    response = client.post("/send-email", headers=ORIGIN, data=FORM)
    assert response.status_code == 200
    assert sent_payload(resend)["to"] == [MAIL_TO]


# 첨부 파일은 이름과 Base64 내용으로 바뀌어 간다 (한글 이름·HWP 포함)
def test_send_with_attachments(client, resend):
    files = [
        ("files", ("사진.png", b"\x89PNG fake image", "image/png")),
        ("files", ("보고서.hwp", b"fake hwp", "application/octet-stream")),
    ]
    response = client.post("/send-email", headers=ORIGIN, data=FORM, files=files)
    assert response.status_code == 200
    attachments = sent_payload(resend)["attachments"]
    assert [item["filename"] for item in attachments] == ["사진.png", "보고서.hwp"]
    assert [base64.b64decode(item["content"]) for item in attachments] == [b"\x89PNG fake image", b"fake hwp"]


# 합계가 정확히 4MB면 보낸다
def test_attachment_size_limit_inclusive(client, resend):
    half = MAX_TOTAL_BYTES // 2
    files = [("files", ("a.pdf", b"a" * half, "application/pdf")), ("files", ("b.pdf", b"b" * half, "application/pdf"))]
    assert client.post("/send-email", headers=ORIGIN, data=FORM, files=files).status_code == 200


# 화면에서 고칠 수 있는 첨부 문제는 400과 안내 문구, Resend는 부르지 않는다
@pytest.mark.parametrize(("files", "text"), [
    ([("files", (f"{index}.png", b"x", "image/png")) for index in range(4)], "최대 3개"),
    ([("files", ("setup.exe", b"x", "application/octet-stream"))], "첨부할 수 있어요"),
    ([("files", ("noextension", b"x", "application/octet-stream"))], "첨부할 수 있어요"),
    ([("files", ("a.pdf", b"a" * (MAX_TOTAL_BYTES // 2), "application/pdf")),
      ("files", ("b.pdf", b"b" * (MAX_TOTAL_BYTES // 2 + 1), "application/pdf"))], "4MB"),
])
def test_attachment_errors(client, resend, files, text):
    response = client.post("/send-email", headers=ORIGIN, data=FORM, files=files)
    assert response.status_code == 400
    assert text in response.json()["detail"]
    assert resend["requests"] == []


# 형식이 틀린 이메일(줄바꿈으로 머리글을 끼워 넣는 시도 포함)·빈 내용·빈 이메일은 422, Resend는 부르지 않는다
@pytest.mark.parametrize("form", [
    {"reply_to": "not-an-email", "message": "내용"},
    {"reply_to": "user@example.com\nBcc: other@example.com", "message": "내용"},
    {"reply_to": "user@example.com", "message": "   "},
    {"reply_to": "", "message": "내용"},
    {"reply_to": "user@example.com", "message": "가" * 5001},
    {"message": "내용"},
])
def test_invalid_form(client, resend, form):
    assert client.post("/send-email", headers=ORIGIN, data=form).status_code == 422
    assert resend["requests"] == []


# API 키가 없으면 503. 화면에는 설정 이름 같은 내부 정보를 보내지 않는다
def test_missing_api_key(client, resend, monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY")
    response = client.post("/send-email", headers=ORIGIN, data=FORM)
    assert response.status_code == 503
    assert "RESEND" not in response.json()["detail"]
    assert resend["requests"] == []


# Resend가 거절하면 502. 거절 이유(Resend 원문)는 화면에 보내지 않는다
def test_resend_rejects(client, resend):
    resend["status"] = 403
    response = client.post("/send-email", headers=ORIGIN, data=FORM)
    assert response.status_code == 502
    assert "verified" not in response.json()["detail"]


def test_resend_unreachable(client, resend):
    resend["unreachable"] = True
    assert client.post("/send-email", headers=ORIGIN, data=FORM).status_code == 502


# 우리 화면이 아닌 곳(Origin 없음·다른 주소)에서 온 요청은 403
@pytest.mark.parametrize("headers", [{}, {"Origin": "https://evil.example.com"}])
def test_requires_frontend(client, resend, headers):
    assert client.post("/send-email", headers=headers, data=FORM).status_code == 403
    assert resend["requests"] == []


# [추가 12/23] 문의는 모두 합쳐 하루 20통까지. 보내지 않은 요청(첨부 오류)은 세지 않고, 한도를 넘으면 Resend를 부르지 않는다
def test_daily_limit(client, resend, monkeypatch):
    now = [1_000_000.0]
    monkeypatch.setattr(rate_limit, "time", lambda: now[0])
    wrong_file = [("files", ("setup.exe", b"x", "application/octet-stream"))]
    for index in range(20):
        form = {**FORM, "reply_to": f"user{index}@example.com"}  # 이메일을 바꿔도 합쳐서 센다
        assert client.post("/send-email", headers=ORIGIN, data=form, files=wrong_file).status_code == 400
        assert client.post("/send-email", headers=ORIGIN, data=form).status_code == 200
    response = client.post("/send-email", headers=ORIGIN, data=FORM)
    assert response.status_code == 429 and "직접 보내" in response.json()["detail"]
    assert len(resend["requests"]) == 20
    now[0] += 24 * 60 * 60
    assert client.post("/send-email", headers=ORIGIN, data=FORM).status_code == 200  # 하루가 지나면 다시 받는다
