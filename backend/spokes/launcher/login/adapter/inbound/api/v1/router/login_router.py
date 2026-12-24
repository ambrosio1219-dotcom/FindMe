# [수정 12/21] 로그인 라우터(입력 어댑터) = 로그인·로그아웃·로그인 확인·구글 간편 로그인 (main.py에서 옮김, 주소와 쿠키 이름은 그대로)
# 입력 확인과 쿠키 넣고 빼기만 하고, 규칙은 LoginInteractor, Supabase 호출은 SupabaseAuthGateway에 맡긴다
# [수정 12/22] controller/login_controller.py에서 옮김. 라우터가 인터랙터에 Supabase 인증(출력 어댑터)을 끼워 조립한다
# 상태를 바꾸는 POST(/login·/login/code·/login/code/verify·/logout·/auth/google/link)는 router(main.py가 require_frontend를 건다), 나머지 GET은 read_router
# current_user·require_admin은 다른 모듈 라우터에도 거는 확인이라 main.py가 여기서 불러가 쓴다
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response
from fastapi.responses import RedirectResponse

from frontend_origins import FRONTEND_ORIGINS

from ......use_cases.dtos.login_dto import (
    CodeCredentials,
    CodeRequest,
    CodeResult,
    Credentials,
    GoogleLinkStart,
    GoogleLinkStatus,
    LoginUser,
    LogoutResult,
)
from ......use_cases.interactors.login_interactor import LoginInteractor, is_admin
from ......use_cases.ports.input_port import (
    CodeNotAllowedError,
    CodeSendError,
    GoogleLinkError,
    InputPort,
    LoginFailedError,
    LogoutFailedError,
    SessionExpiredError,
)
from .....outbound.gateway.supabase_auth_gateway import SupabaseAuthGateway

router = APIRouter()
# 브라우저는 같은 주소로 보내는 GET에 Origin 헤더를 붙이지 않아서, 조회·이동(GET)은 require_frontend 없는 라우터에 둔다
read_router = APIRouter()
login_service: InputPort = LoginInteractor(SupabaseAuthGateway())

COOKIE = "naebiseo_access"
GOOGLE_VERIFIER = "naebiseo_google_verifier"  # [추가 12/17] 구글 로그인 시작~콜백 사이에만 쓰는 PKCE 확인값 쿠키
GOOGLE_LINK = "naebiseo_google_link"  # [추가 12/23] 로그인이 아니라 계정을 연결하러 갔다는 표시 (콜백에서 라운지로 돌아감)


async def current_user(naebiseo_access: str | None = Cookie(default=None)):
    if not naebiseo_access:
        raise HTTPException(401, "로그인해 주세요.")
    try:
        return await login_service.current_user(naebiseo_access)
    except SessionExpiredError as error:
        raise HTTPException(401, "다시 로그인해 주세요.") from error


# [추가 12/18] 관리자 전용 엔드포인트에 거는 확인: 로그인한 사용자가 ADMIN_EMAIL이 아니면 403 (화면에서 숨기는 것만으로 막지 않는다)
async def require_admin(user=Depends(current_user)):
    if not is_admin(user["email"]):
        raise HTTPException(403, "관리자만 쓸 수 있습니다.")


def set_login_cookie(response: Response, token: str, lifetime: int) -> None:
    response.set_cookie(COOKIE, token, httponly=True, samesite="lax", max_age=lifetime)


@router.post("/login", response_model=LoginUser)
async def login(data: Credentials, response: Response) -> LoginUser:
    try:
        token, lifetime, user = await login_service.login(data)
    except LoginFailedError as error:
        # [수정 12/23] 구글을 연결한 계정은 비밀번호로 들어올 수 없다. 어느 쪽인지 알려 주지 않고 같은 문구로 답한다
        raise HTTPException(401, "이메일 또는 비밀번호를 확인하세요. Google을 연결한 계정은 \"Google로 로그인\"을 눌러 주세요.") from error
    set_login_cookie(response, token, lifetime)
    return user


# [추가 12/23] 최초 로그인 (화면 frontend/components/login-code-form.tsx): 등록된 이메일로 6자리 코드를 받아 비밀번호 없이 들어온다
@router.post("/login/code", response_model=CodeResult)
async def send_login_code(data: CodeRequest) -> CodeResult:
    try:
        await login_service.send_login_code(data)
    except CodeSendError as error:
        raise HTTPException(502, "코드를 보내지 못했어요. 잠시 후 다시 시도하세요.") from error
    return CodeResult(sent=True)


@router.post("/login/code/verify", response_model=LoginUser)
async def login_with_code(data: CodeCredentials, response: Response) -> LoginUser:
    try:
        token, lifetime, user = await login_service.login_with_code(data)
    except LoginFailedError as error:
        raise HTTPException(401, "코드가 맞지 않거나 시간이 지났어요. 다시 확인해 주세요.") from error
    except CodeNotAllowedError as error:
        raise HTTPException(409, "이미 Google 계정을 연결한 계정이에요. 돌아가서 \"Google로 로그인\"을 눌러 주세요.") from error
    set_login_cookie(response, token, lifetime)
    return user


# [추가 12/17] 구글 간편 로그인: 시작(/auth/google)과 콜백(/auth/callback)을 백엔드가 처리하고 토큰은 /login과 같은 쿠키에 넣는다
# 흐름: 버튼 → /auth/google → Supabase → 구글 → Supabase → /auth/callback?code= → 쿠키 → /login (app-shell.tsx가 /ai·/admin으로 옮김)
# origin은 버튼이 보낸 프론트 주소. 허용 목록에 있는 주소로만 돌아가게 한다 (Vercel을 거치면 원래 주소 헤더가 바뀔 수 있어 직접 받음)
@read_router.get("/auth/google")
def google_login(origin: str):
    if origin not in FRONTEND_ORIGINS:
        raise HTTPException(400, "허용되지 않은 요청입니다.")
    authorize_url, verifier = login_service.start_google_login(origin)
    response = RedirectResponse(authorize_url, status_code=302)
    response.set_cookie(GOOGLE_VERIFIER, verifier, httponly=True, samesite="lax", max_age=600)
    response.delete_cookie(GOOGLE_LINK, httponly=True, samesite="lax")  # 연결하다 만 표시가 남아 있으면 지움
    return response


# [추가 12/23] 구글 계정 연결 (화면: 라운지 위쪽 안내 frontend/components/google-link.tsx)
# 도메인 이메일로 로그인한 계정에 구글을 연결해 두면 다음부터 "Google로 로그인"으로 같은 계정에 들어온다
# 흐름: 버튼 → POST /auth/google/link → 구글 → Supabase → /auth/callback?code= → 쿠키 → /lounge
@read_router.get("/auth/google/link", response_model=GoogleLinkStatus)
async def google_link_status(user=Depends(current_user)) -> GoogleLinkStatus:
    return GoogleLinkStatus(linked=login_service.google_linked(user))


# 돌아올 주소는 Origin 헤더 그대로 쓴다 (main.py의 require_frontend가 허용 목록으로 이미 확인함)
@router.post("/auth/google/link", response_model=GoogleLinkStart, dependencies=[Depends(current_user)])
async def start_google_link(
    response: Response, origin: str = Header(), naebiseo_access: str = Cookie(default=""),
) -> GoogleLinkStart:
    try:
        url, verifier = await login_service.start_google_link(naebiseo_access, origin)
    except GoogleLinkError as error:
        raise HTTPException(502, "Google 계정 연결을 시작하지 못했어요. 잠시 후 다시 시도하세요.") from error
    response.set_cookie(GOOGLE_VERIFIER, verifier, httponly=True, samesite="lax", max_age=600)
    response.set_cookie(GOOGLE_LINK, "1", httponly=True, samesite="lax", max_age=600)
    return GoogleLinkStart(url=url)


@read_router.get("/auth/callback")
async def google_callback(
    code: str | None = None, error_code: str | None = None,
    naebiseo_google_verifier: str | None = Cookie(default=None), naebiseo_google_link: str | None = Cookie(default=None),
):
    session = None
    if code and naebiseo_google_verifier:
        session = await login_service.exchange_google_code(code, naebiseo_google_verifier)
    # 성공·실패 모두 /login으로 보낸다 (상대 주소라 브라우저가 지금 프론트 주소 기준으로 이동)
    # 로그인됐으면 app-shell.tsx가 관리자는 /admin, 그 외는 /ai로 옮기고, 취소·실패면 로그인 화면이 그대로 보인다
    path = "/login"
    # [추가 12/23] 계정을 연결하러 갔던 것이면 라운지로 돌아간다. 실패 이유는 google_link 값을 보고 화면이 알려 준다
    if naebiseo_google_link:
        path = "/lounge"
        if session is None:  # taken = 그 구글 계정이 이미 다른 계정으로 가입돼 있음
            path += "?google_link=" + ("taken" if error_code == "identity_already_exists" else "failed")
    response = RedirectResponse(path, status_code=302)
    response.delete_cookie(GOOGLE_VERIFIER, httponly=True, samesite="lax")
    response.delete_cookie(GOOGLE_LINK, httponly=True, samesite="lax")
    if session:
        set_login_cookie(response, *session)
    return response


@read_router.get("/me", response_model=LoginUser)
async def me(user=Depends(current_user)) -> LoginUser:
    return login_service.login_user(user["email"])


@router.post("/logout", response_model=LogoutResult)
async def logout(response: Response, naebiseo_access: str | None = Cookie(default=None)) -> LogoutResult:
    if naebiseo_access:
        try:
            await login_service.logout(naebiseo_access)
        except LogoutFailedError as error:
            raise HTTPException(502, "로그아웃에 실패했습니다. 다시 시도하세요.") from error
    response.delete_cookie(COOKIE, httponly=True, samesite="lax")
    return LogoutResult(ok=True)
