# [추가 12/17] 구글 간편 로그인 GET /auth/google·/auth/callback 테스트 (Supabase는 부르지 않고 가짜 응답으로 확인)
# [수정 12/21] backend/test_auth.py에서 옮김 (로그인 코드를 main.py에서 launcher/login으로 옮기면서). /login·/me·/logout 테스트를 더함
# 실행: backend 폴더에서 python -m pytest spokes/launcher/login/test_login.py -v
import base64
import hashlib
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

import main
from spokes.launcher.login.adapter.inbound.api.v1.router.login_router import COOKIE, GOOGLE_VERIFIER
from spokes.launcher.login.adapter.outbound.gateway import supabase_auth_gateway  # 가짜 Supabase(auth_request)를 끼우는 곳

ORIGIN = "http://127.0.0.1:5173"


class FakeResult:
    def __init__(self, ok: bool, body: dict, status_code: int | None = None):
        self.is_success = ok
        self.body = body
        self.status_code = status_code if status_code is not None else (200 if ok else 400)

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

    monkeypatch.setattr(supabase_auth_gateway, "auth_request", auth_request)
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
    verifier = response.cookies[GOOGLE_VERIFIER]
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
    client.cookies.set(GOOGLE_VERIFIER, "verifier-in-browser")
    response = client.get("/auth/callback", params={"code": "code-from-supabase"})
    assert response.status_code == 302 and response.headers["location"] == "/login"
    assert asked == [("POST", "token?grant_type=pkce", {"auth_code": "code-from-supabase", "code_verifier": "verifier-in-browser"})]
    cookies = response.headers.get_list("set-cookie")
    assert any(cookie.startswith(f"{COOKIE}=access-from-google") and "HttpOnly" in cookie for cookie in cookies)
    assert any(cookie.startswith(f'{GOOGLE_VERIFIER}=""') for cookie in cookies)  # 확인값은 한 번 쓰고 지운다


@pytest.mark.parametrize("ok, params, verifier", [
    (False, {"code": "code-from-supabase"}, "verifier-in-browser"),  # Supabase가 교환을 거절
    (True, {"error": "access_denied"}, "verifier-in-browser"),  # 구글 화면에서 취소
    (True, {"code": "code-from-supabase"}, None),  # 확인값 쿠키가 없음 (다른 브라우저에서 시작)
])
def test_google_callback_failure_stays_logged_out(client, monkeypatch, ok, params, verifier):
    fake_supabase(monkeypatch, ok=ok)
    if verifier:
        client.cookies.set(GOOGLE_VERIFIER, verifier)
    response = client.get("/auth/callback", params=params)
    assert response.status_code == 302 and response.headers["location"] == "/login"
    assert not any(cookie.startswith(f"{COOKIE}=") for cookie in response.headers.get_list("set-cookie"))


# [추가 12/21] 이메일·비밀번호 로그인 /login, 로그인 확인 /me, 로그아웃 /logout (main.py에서 옮기기 전에 지금 동작을 그대로 적어 둔 테스트)
ADMIN = "admin@example.com"


def fake_auth(monkeypatch, ok: bool, reply: dict, status_code: int | None = None) -> list:
    # Supabase 인증 요청을 (방식, 경로, 토큰, 본문)으로 기록하고 reply를 돌려준다
    asked = []

    async def auth_request(method, path, *, token=None, body=None):
        asked.append((method, path, token, body))
        return FakeResult(ok, reply, status_code)

    monkeypatch.setattr(supabase_auth_gateway, "auth_request", auth_request)
    return asked


def test_login_sets_cookie_and_returns_only_email(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    session = {"access_token": "access-from-password", "expires_in": 3600, "refresh_token": "secret",
               "user": {"email": "Admin@Example.com", "id": "u1"}}
    asked = fake_auth(monkeypatch, ok=True, reply=session)
    response = client.post("/login", json={"email": "Admin@Example.com", "password": "pw"}, headers={"Origin": ORIGIN})

    assert response.status_code == 200
    assert response.json() == {"email": "Admin@Example.com", "is_admin": True}  # 관리자 이메일은 대소문자 무시, 토큰은 본문에 없음
    assert asked == [("POST", "token?grant_type=password", None, {"email": "Admin@Example.com", "password": "pw"})]
    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{COOKIE}=access-from-password") and "HttpOnly" in cookie and "Max-Age=3600" in cookie


def test_login_wrong_password(client, monkeypatch):
    fake_auth(monkeypatch, ok=False, reply={"error": "invalid_grant"})
    response = client.post("/login", json={"email": "a@example.com", "password": "x"}, headers={"Origin": ORIGIN})
    assert response.status_code == 401
    assert response.json() == {"detail": "이메일 또는 비밀번호를 확인하세요."}
    assert "set-cookie" not in response.headers


def test_login_needs_frontend_origin(client, monkeypatch):
    asked = fake_auth(monkeypatch, ok=True, reply={})
    assert client.post("/login", json={"email": "a@example.com", "password": "x"}).status_code == 403
    assert client.post("/login", json={"email": "a@example.com"}, headers={"Origin": ORIGIN}).status_code == 422
    assert asked == []


def test_me_without_cookie(client, monkeypatch):
    asked = fake_auth(monkeypatch, ok=True, reply={})
    response = client.get("/me")
    assert response.status_code == 401 and response.json() == {"detail": "로그인해 주세요."}
    assert asked == []


def test_me_with_cookie(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    asked = fake_auth(monkeypatch, ok=True, reply={"email": "user@example.com", "id": "u2"})
    client.cookies.set(COOKIE, "token-in-cookie")
    response = client.get("/me")
    assert response.status_code == 200
    assert response.json() == {"email": "user@example.com", "is_admin": False}
    assert asked == [("GET", "user", "token-in-cookie", None)]


def test_me_expired_token(client, monkeypatch):
    fake_auth(monkeypatch, ok=False, reply={}, status_code=401)
    client.cookies.set(COOKIE, "old-token")
    response = client.get("/me")
    assert response.status_code == 401 and response.json() == {"detail": "다시 로그인해 주세요."}


@pytest.mark.parametrize("ok, status_code", [(True, 204), (False, 401), (False, 403)])  # 이미 끝난 세션도 로그아웃 성공
def test_logout_clears_cookie(client, monkeypatch, ok, status_code):
    asked = fake_auth(monkeypatch, ok=ok, reply={}, status_code=status_code)
    client.cookies.set(COOKIE, "token-in-cookie")
    response = client.post("/logout", headers={"Origin": ORIGIN})
    assert response.status_code == 200 and response.json() == {"ok": True}
    assert asked == [("POST", "logout?scope=local", "token-in-cookie", None)]
    assert response.headers["set-cookie"].startswith(f'{COOKIE}=""')


def test_logout_without_cookie(client, monkeypatch):
    asked = fake_auth(monkeypatch, ok=True, reply={})
    response = client.post("/logout", headers={"Origin": ORIGIN})
    assert response.status_code == 200 and asked == []


def test_logout_failure(client, monkeypatch):
    fake_auth(monkeypatch, ok=False, reply={}, status_code=400)
    client.cookies.set(COOKIE, "token-in-cookie")
    response = client.post("/logout", headers={"Origin": ORIGIN})
    assert response.status_code == 502 and response.json() == {"detail": "로그아웃에 실패했습니다. 다시 시도하세요."}


def test_logout_needs_frontend_origin(client, monkeypatch):
    asked = fake_auth(monkeypatch, ok=True, reply={})
    client.cookies.set(COOKIE, "token-in-cookie")
    assert client.post("/logout").status_code == 403
    assert asked == []
