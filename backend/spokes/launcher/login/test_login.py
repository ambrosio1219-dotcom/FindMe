# [추가 12/17] 구글 간편 로그인 GET /auth/google·/auth/callback 테스트 (Supabase는 부르지 않고 가짜 응답으로 확인)
# [수정 12/21] backend/test_auth.py에서 옮김 (로그인 코드를 main.py에서 launcher/login으로 옮기면서). /login·/me·/logout 테스트를 더함
# 실행: backend 폴더에서 python -m pytest spokes/launcher/login/test_login.py -v
import base64
import hashlib
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

import main
from spokes.launcher.login.adapter.inbound.api.v1.router.login_router import COOKIE, GOOGLE_LINK, GOOGLE_VERIFIER
from spokes.launcher.login.adapter.outbound.gateway import supabase_auth_gateway  # 가짜 Supabase(auth_request)를 끼우는 곳

ORIGIN = "http://127.0.0.1:5173"


class FakeResult:
    def __init__(self, ok: bool, body: dict, status_code: int | None = None):
        self.is_success = ok
        self.body = body
        self.status_code = status_code if status_code is not None else (200 if ok else 400)
        self.text = str(body)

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


# [추가 12/23] 구글 계정 연결 /auth/google/link: 도메인 이메일로 로그인한 계정에 구글을 연결한다 (화면: 라운지 위쪽 안내)
GOOGLE_URL = "https://accounts.google.com/o/oauth2/v2/auth?state=abc"
MEMBER = {"email": "member@example.com", "identities": [{"provider": "email"}]}


def fake_link(monkeypatch, ok: bool = True) -> list:
    # 로그인 확인(user)에는 팀원을, 연결 시작에는 구글 주소(ok가 아니면 꺼져 있다는 404)를 돌려준다
    asked = []

    async def auth_request(method, path, *, token=None, body=None):
        asked.append((method, path, token))
        if path == "user":
            return FakeResult(True, MEMBER)
        return FakeResult(True, {"url": GOOGLE_URL}) if ok else FakeResult(False, {"error_code": "manual_linking_disabled"}, 404)

    monkeypatch.setattr(supabase_auth_gateway, "auth_request", auth_request)
    return asked


def deleted(response, name: str) -> bool:
    return any(cookie.startswith(f'{name}=""') for cookie in response.headers.get_list("set-cookie"))


def test_google_link_needs_login_and_frontend(client, monkeypatch):
    asked = fake_link(monkeypatch)
    assert client.get("/auth/google/link").status_code == 401
    assert client.post("/auth/google/link", headers={"Origin": ORIGIN}).status_code == 401
    client.cookies.set(COOKIE, "token-in-cookie")
    assert client.post("/auth/google/link").status_code == 403
    assert client.post("/auth/google/link", headers={"Origin": "https://evil.example.com"}).status_code == 403
    assert asked == []


def test_google_link_starts_with_own_token_and_pkce(client, monkeypatch):
    asked = fake_link(monkeypatch)
    client.cookies.set(COOKIE, "token-in-cookie")
    response = client.post("/auth/google/link", headers={"Origin": ORIGIN})
    assert response.status_code == 200 and response.json() == {"url": GOOGLE_URL}

    method, path, token = asked[-1]
    assert (method, token) == ("GET", "token-in-cookie")  # 본인 토큰으로 물어야 본인 계정에 연결된다
    assert urlparse(path).path == "user/identities/authorize"
    query = {key: values[0] for key, values in parse_qs(urlparse(path).query).items()}
    assert query["provider"] == "google" and query["skip_http_redirect"] == "true"
    assert query["redirect_to"] == f"{ORIGIN}/api/auth/callback"
    verifier = response.cookies[GOOGLE_VERIFIER]
    expected = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    assert query["code_challenge"] == expected and query["code_challenge_method"] == "s256"
    assert response.cookies[GOOGLE_LINK] and all("HttpOnly" in cookie for cookie in response.headers.get_list("set-cookie"))


def test_google_link_refused(client, monkeypatch):
    # Supabase 대시보드에서 Allow manual linking이 꺼져 있으면: 이유는 서버 로그에만 남기고 쿠키는 만들지 않는다
    fake_link(monkeypatch, ok=False)
    client.cookies.set(COOKIE, "token-in-cookie")
    response = client.post("/auth/google/link", headers={"Origin": ORIGIN})
    assert response.status_code == 502 and "manual_linking" not in response.text
    assert "set-cookie" not in response.headers


@pytest.mark.parametrize("identities, linked", [
    ([{"provider": "email"}], False), ([{"provider": "email"}, {"provider": "google"}], True), ([], False), (None, False),
])
def test_google_link_status(client, monkeypatch, identities, linked):
    fake_auth(monkeypatch, ok=True, reply={"email": "member@example.com", "identities": identities})
    client.cookies.set(COOKIE, "token-in-cookie")
    response = client.get("/auth/google/link")
    assert response.status_code == 200 and response.json() == {"linked": linked}


def test_google_link_callback_returns_to_lounge(client, monkeypatch):
    fake_supabase(monkeypatch, ok=True)
    client.cookies.set(GOOGLE_VERIFIER, "verifier-in-browser")
    client.cookies.set(GOOGLE_LINK, "1")
    response = client.get("/auth/callback", params={"code": "code-from-supabase"})
    assert response.status_code == 302 and response.headers["location"] == "/lounge"
    assert any(cookie.startswith(f"{COOKIE}=access-from-google") for cookie in response.headers.get_list("set-cookie"))
    assert deleted(response, GOOGLE_VERIFIER) and deleted(response, GOOGLE_LINK)


@pytest.mark.parametrize("ok, params, reason", [
    (True, {"error": "invalid_request", "error_code": "identity_already_exists"}, "taken"),  # 그 구글 계정으로 이미 따로 가입함
    (True, {"error": "access_denied"}, "failed"),  # 구글 화면에서 취소
    (False, {"code": "code-from-supabase"}, "failed"),  # Supabase가 교환을 거절
])
def test_google_link_callback_failure_keeps_login(client, monkeypatch, ok, params, reason):
    fake_supabase(monkeypatch, ok=ok)
    client.cookies.set(GOOGLE_VERIFIER, "verifier-in-browser")
    client.cookies.set(GOOGLE_LINK, "1")
    response = client.get("/auth/callback", params=params)
    assert response.status_code == 302 and response.headers["location"] == f"/lounge?google_link={reason}"
    assert not any(cookie.startswith(f"{COOKIE}=") for cookie in response.headers.get_list("set-cookie"))  # 지금 로그인은 그대로
    assert deleted(response, GOOGLE_LINK)


def test_google_login_forgets_unfinished_link(client, monkeypatch):
    # 연결하다 그만둔 뒤 구글로 로그인하면, 라운지가 아니라 평소처럼 로그인 흐름을 탄다
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    client.cookies.set(GOOGLE_LINK, "1")
    assert deleted(client.get("/auth/google", params={"origin": ORIGIN}), GOOGLE_LINK)


# [추가 12/23] 최초 로그인 /login/code·/login/code/verify: 등록된 이메일로 6자리 코드를 받아 비밀번호 없이 로그인 (화면: 로그인의 "최초 로그인")
def fake_code_login(monkeypatch, providers: list[str]) -> list:
    # 코드는 맞고, 로그인한 계정에 연결된 로그인 방법은 providers
    asked = []
    user = {"email": "member@example.com", "identities": [{"provider": provider} for provider in providers]}

    async def auth_request(method, path, *, token=None, body=None):
        asked.append((method, path, token, body))
        return FakeResult(True, user if path == "user" else {"access_token": "access-from-code", "expires_in": 3600, "refresh_token": "secret", "user": user})

    monkeypatch.setattr(supabase_auth_gateway, "auth_request", auth_request)
    return asked


@pytest.mark.parametrize("ok, reply, status_code", [
    (True, {}, 200),
    (False, {"error_code": "otp_disabled"}, 422),  # 등록되지 않은 이메일: 누가 등록돼 있는지 모르게 똑같이 답한다
])
def test_send_code_answers_the_same(client, monkeypatch, ok, reply, status_code):
    asked = fake_auth(monkeypatch, ok=ok, reply=reply, status_code=status_code)
    response = client.post("/login/code", json={"email": "member@example.com"}, headers={"Origin": ORIGIN})
    assert response.status_code == 200 and response.json() == {"sent": True}
    assert asked == [("POST", "otp", None, {"email": "member@example.com", "create_user": False})]  # 새 계정은 만들지 않는다
    assert "set-cookie" not in response.headers


def test_send_code_failure_hides_reason(client, monkeypatch):
    # 메일 서버(SMTP)를 연결하지 않아 팀원에게 보낼 수 없을 때: 보냈다고 하지 않고, 이유는 서버 로그에만 남긴다
    fake_auth(monkeypatch, ok=False, reply={"error_code": "email_address_not_authorized"}, status_code=400)
    response = client.post("/login/code", json={"email": "member@example.com"}, headers={"Origin": ORIGIN})
    assert response.status_code == 502 and "authorized" not in response.text


def test_code_login_sets_cookie(client, monkeypatch):
    asked = fake_code_login(monkeypatch, providers=["email"])
    response = client.post("/login/code/verify", json={"email": "member@example.com", "code": "012345"}, headers={"Origin": ORIGIN})
    assert response.status_code == 200 and response.json() == {"email": "member@example.com", "is_admin": False}
    assert asked[0] == ("POST", "verify", None, {"type": "email", "email": "member@example.com", "token": "012345"})
    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{COOKIE}=access-from-code") and "HttpOnly" in cookie and "Max-Age=3600" in cookie


def test_code_login_wrong_code(client, monkeypatch):
    fake_auth(monkeypatch, ok=False, reply={"error_code": "otp_expired"}, status_code=403)
    response = client.post("/login/code/verify", json={"email": "member@example.com", "code": "000000"}, headers={"Origin": ORIGIN})
    assert response.status_code == 401 and "코드" in response.json()["detail"]
    assert "set-cookie" not in response.headers


def test_code_login_closed_after_google_link(client, monkeypatch):
    # 구글을 연결한 계정은 코드가 맞아도 들여보내지 않고, 방금 생긴 세션을 끝낸다
    asked = fake_code_login(monkeypatch, providers=["email", "google"])
    response = client.post("/login/code/verify", json={"email": "member@example.com", "code": "012345"}, headers={"Origin": ORIGIN})
    assert response.status_code == 409 and "Google" in response.json()["detail"]
    assert "set-cookie" not in response.headers
    assert asked[-1] == ("POST", "logout?scope=local", "access-from-code", None)


@pytest.mark.parametrize("path, body", [
    ("/login/code", {"email": "not-an-email"}),
    ("/login/code/verify", {"email": "member@example.com", "code": "12345"}),
    ("/login/code/verify", {"email": "member@example.com", "code": "1234567"}),
    ("/login/code/verify", {"email": "member@example.com", "code": "12a456"}),
    ("/login/code/verify", {"email": "not-an-email", "code": "123456"}),
])
def test_code_login_checks_input_and_origin(client, monkeypatch, path, body):
    asked = fake_auth(monkeypatch, ok=True, reply={})
    assert client.post(path, json=body, headers={"Origin": ORIGIN}).status_code == 422
    assert client.post(path, json={"email": "member@example.com", "code": "123456"}).status_code == 403
    assert asked == []
