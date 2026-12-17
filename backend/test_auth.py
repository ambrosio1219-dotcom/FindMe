# [추가 12/17] 구글 간편 로그인 GET /auth/google·/auth/callback 테스트 (Supabase는 부르지 않고 가짜 응답으로 확인)
# 실행: backend 폴더에서 python -m pytest test_auth.py -v
import base64
import hashlib
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

import main

ORIGIN = "http://127.0.0.1:5173"


class FakeResult:
    def __init__(self, ok: bool, body: dict):
        self.is_success = ok
        self.body = body

    def json(self) -> dict:
        return self.body


@pytest.fixture
def client():
    return TestClient(main.app, follow_redirects=False)


def fake_supabase(monkeypatch, ok: bool) -> list:
    # 토큰 교환 요청을 기록하고, ok에 따라 세션 또는 실패를 돌려준다
    asked = []

    async def auth_request(method, path, *, token=None, body=None):
        asked.append((method, path, body))
        return FakeResult(ok, {"access_token": "access-from-google", "expires_in": 3600} if ok else {})

    monkeypatch.setattr(main, "auth_request", auth_request)
    return asked


def test_google_login_sends_to_supabase_with_pkce(client, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    response = client.get("/auth/google", params={"origin": ORIGIN})
    assert response.status_code == 302
    location = urlparse(response.headers["location"])
    assert (location.netloc, location.path) == ("example.supabase.co", "/auth/v1/authorize")
    query = {key: values[0] for key, values in parse_qs(location.query).items()}
    assert query["provider"] == "google" and query["code_challenge_method"] == "s256"
    assert query["redirect_to"] == f"{ORIGIN}/api/auth/callback"
    assert query["prompt"] == "select_account"  # 구글이 매번 계정 선택 창을 띄움
    # 쿠키의 확인값을 해시하면 Supabase에 보낸 값과 같아야 한다
    verifier = response.cookies[main.GOOGLE_VERIFIER]
    expected = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    assert query["code_challenge"] == expected
    assert "httponly" in response.headers["set-cookie"].lower()


def test_google_login_rejects_unknown_origin(client, monkeypatch):
    # 허용 목록에 없는 주소로는 돌아가지 않는다 (남의 사이트로 로그인 결과를 보내는 것 방지)
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    response = client.get("/auth/google", params={"origin": "https://evil.example.com"})
    assert response.status_code == 400 and "location" not in response.headers


def test_google_callback_sets_login_cookie(client, monkeypatch):
    asked = fake_supabase(monkeypatch, ok=True)
    client.cookies.set(main.GOOGLE_VERIFIER, "verifier-in-browser")
    response = client.get("/auth/callback", params={"code": "code-from-supabase"})
    assert response.status_code == 302 and response.headers["location"] == "/login"
    assert asked == [("POST", "token?grant_type=pkce", {"auth_code": "code-from-supabase", "code_verifier": "verifier-in-browser"})]
    cookies = response.headers.get_list("set-cookie")
    assert any(cookie.startswith(f"{main.COOKIE}=access-from-google") and "HttpOnly" in cookie for cookie in cookies)
    assert any(cookie.startswith(f'{main.GOOGLE_VERIFIER}=""') for cookie in cookies)  # 확인값은 한 번 쓰고 지운다


@pytest.mark.parametrize("ok, params, verifier", [
    (False, {"code": "code-from-supabase"}, "verifier-in-browser"),  # Supabase가 교환을 거절
    (True, {"error": "access_denied"}, "verifier-in-browser"),  # 구글 화면에서 취소
    (True, {"code": "code-from-supabase"}, None),  # 확인값 쿠키가 없음 (다른 브라우저에서 시작)
])
def test_google_callback_failure_stays_logged_out(client, monkeypatch, ok, params, verifier):
    fake_supabase(monkeypatch, ok=ok)
    if verifier:
        client.cookies.set(main.GOOGLE_VERIFIER, verifier)
    response = client.get("/auth/callback", params=params)
    assert response.status_code == 302 and response.headers["location"] == "/login"
    assert not any(cookie.startswith(f"{main.COOKIE}=") for cookie in response.headers.get_list("set-cookie"))
