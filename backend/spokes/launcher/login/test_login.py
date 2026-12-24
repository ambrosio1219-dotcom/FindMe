# [추가 12/17] 구글 간편 로그인 GET /auth/google·/auth/callback 테스트 (Supabase는 부르지 않고 가짜 응답으로 확인)
# [수정 12/21] backend/test_auth.py에서 옮김 (로그인 코드를 main.py에서 launcher/login으로 옮기면서). /login·/me·/logout 테스트를 더함
# 실행: backend 폴더에서 python -m pytest spokes/launcher/login/test_login.py -v
import asyncio
import base64
import hashlib
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

import main
import rate_limit
from spokes.launcher.login.adapter.inbound.api.v1.router.login_router import COOKIE, GOOGLE_LINK, GOOGLE_VERIFIER
from spokes.launcher.login.adapter.outbound.gateway import supabase_auth_gateway  # 가짜 Supabase(auth_request)를 끼우는 곳
from spokes.launcher.login.use_cases.dtos.login_dto import Credentials
from spokes.launcher.login.use_cases.interactors.login_interactor import (
    CODE_GAP_LIMIT,
    CODE_LIMIT,
    CODE_MAIL_LIMIT,
    PASSWORD_LIMIT,
    LoginInteractor,
)
from spokes.launcher.login.use_cases.ports.input_port import LoginFailedError

ORIGIN = "http://127.0.0.1:5173"
LOGIN_FAILED = {"detail": "이메일 또는 비밀번호를 확인하세요. Google을 연결한 계정은 \"Google로 로그인\"을 눌러 주세요."}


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
    for limit in (PASSWORD_LIMIT, CODE_LIMIT, CODE_GAP_LIMIT, CODE_MAIL_LIMIT):
        limit.used.clear()  # [추가 12/23] 횟수 제한은 테스트마다 0부터 센다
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
    assert asked == [
        ("POST", "token?grant_type=password", None, {"email": "Admin@Example.com", "password": "pw"}),
        ("GET", "user", "access-from-password", None),  # [추가 12/23] 구글을 연결한 계정인지 확인
    ]
    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{COOKIE}=access-from-password") and "HttpOnly" in cookie and "Max-Age=3600" in cookie


def test_login_wrong_password(client, monkeypatch):
    fake_auth(monkeypatch, ok=False, reply={"error": "invalid_grant"})
    response = client.post("/login", json={"email": "a@example.com", "password": "x"}, headers={"Origin": ORIGIN})
    assert response.status_code == 401
    assert response.json() == LOGIN_FAILED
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


# [추가 12/23] 구글을 연결한 계정(관리자 포함)은 비밀번호로 들어오지 못한다
def test_password_login_closed_after_google_link(client, monkeypatch):
    asked = fake_code_login(monkeypatch, providers=["email", "google"])  # 비밀번호는 맞고, 구글을 연결한 계정
    body = {"email": "member@example.com", "password": "pw"}
    for _ in range(5):
        response = client.post("/login", json=body, headers={"Origin": ORIGIN})
        # 비밀번호가 맞았는지 알 수 없게 틀렸을 때와 똑같이 답하고, 방금 생긴 세션은 끝낸다
        assert response.status_code == 401 and response.json() == LOGIN_FAILED
        assert "set-cookie" not in response.headers
        assert asked[-1] == ("POST", "logout?scope=local", "access-from-code", None)
    assert client.post("/login", json=body, headers={"Origin": ORIGIN}).status_code == 429  # 횟수도 틀렸을 때처럼 센다


# [추가 12/23] 횟수 제한(rate_limit.py): 비밀번호와 코드는 이메일마다 15분에 5번까지 틀릴 수 있다
ATTEMPTS = [("/login", {"password": "x"}), ("/login/code/verify", {"code": "000000"})]


@pytest.mark.parametrize("path, secret", ATTEMPTS)
def test_wrong_attempts_are_limited_per_email(client, monkeypatch, path, secret):
    now = [1_000_000.0]
    monkeypatch.setattr(rate_limit, "time", lambda: now[0])
    asked = fake_auth(monkeypatch, ok=False, reply={"error": "invalid_grant"})

    def attempt(email: str) -> int:
        return client.post(path, json={"email": email, **secret}, headers={"Origin": ORIGIN}).status_code

    same = ["member@example.com", "Member@example.com", "MEMBER@example.com", "member@EXAMPLE.com", "member@example.COM"]
    assert [attempt(email) for email in same] == [401] * 5  # 대소문자만 바꾼 이메일은 같은 계정으로 센다
    assert attempt("member@example.com") == 429 and len(asked) == 5  # 6번째는 Supabase에 묻지도 않는다
    assert attempt("other@example.com") == 401  # 다른 이메일은 따로 센다
    now[0] += 15 * 60
    assert attempt("member@example.com") == 401  # 15분이 지나면 다시 받는다


@pytest.mark.parametrize("path, secret", ATTEMPTS)
def test_successful_login_resets_the_count(client, monkeypatch, path, secret):
    body = {"email": "member@example.com", **secret}
    for _ in range(2):  # 4번 틀리고 맞히기를 두 번 해도 막히지 않는다
        fake_auth(monkeypatch, ok=False, reply={})
        assert [client.post(path, json=body, headers={"Origin": ORIGIN}).status_code for _ in range(4)] == [401] * 4
        fake_code_login(monkeypatch, providers=["email"])
        assert client.post(path, json=body, headers={"Origin": ORIGIN}).status_code == 200


def test_parallel_attempts_are_limited(client):
    # 대답을 기다리지 않고 한꺼번에 20번 보내도 5번까지만 확인한다
    class SlowGateway:
        async def sign_in(self, credentials):
            await asyncio.sleep(0.01)

    async def send_all():
        login = LoginInteractor(SlowGateway()).login
        data = Credentials(email="member@example.com", password="x")
        return await asyncio.gather(*[login(data) for _ in range(20)], return_exceptions=True)

    results = asyncio.run(send_all())
    assert sum(isinstance(result, LoginFailedError) for result in results) == 5
    assert sum(isinstance(result, HTTPException) and result.status_code == 429 for result in results) == 15


@pytest.mark.parametrize("ok, reply, status_code", [(True, {}, 200), (False, {"error_code": "otp_disabled"}, 422)])
def test_code_mails_are_limited_per_email(client, monkeypatch, ok, reply, status_code):
    # 코드 메일은 이메일마다 1분에 한 통, 하루 10통까지. 등록되지 않은 이메일(otp_disabled)도 똑같이 막혀서 차이를 알 수 없다
    now = [1_000_000.0]
    monkeypatch.setattr(rate_limit, "time", lambda: now[0])
    asked = fake_auth(monkeypatch, ok=ok, reply=reply, status_code=status_code)

    def send(email: str) -> int:
        return client.post("/login/code", json={"email": email}, headers={"Origin": ORIGIN}).status_code

    for _ in range(10):
        assert send("member@example.com") == 200
        assert [send("Member@example.com") for _ in range(3)] == [429] * 3  # 연달아 누른 것은 보내지도 않고, 하루 횟수에도 넣지 않는다
        now[0] += 65
    assert send("member@example.com") == 429 and len(asked) == 10  # 11번째
    assert send("other@example.com") == 200
    now[0] += 24 * 60 * 60
    assert send("member@example.com") == 200  # 하루가 지나면 다시 보낸다


def test_rate_limit_forgets_old_keys(monkeypatch):
    # 이메일을 계속 바꿔 보내도 시간이 지난 것은 지워져 메모리에 쌓이지 않는다. 아직 시간이 남은 대상은 그대로 센다
    now = [1_000_000.0]
    monkeypatch.setattr(rate_limit, "time", lambda: now[0])
    limit = rate_limit.RateLimit(limit=1, seconds=60, message="그만")
    for index in range(100):
        limit.use(f"old{index}")
    now[0] += 59
    limit.use("recent")
    now[0] += 1
    limit.use("new")
    assert set(limit.used) == {"recent", "new"}
    with pytest.raises(HTTPException):
        limit.use("recent")
