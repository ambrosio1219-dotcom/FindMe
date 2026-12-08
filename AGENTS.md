# AGENTS.md

이 저장소에서 작업하는 코딩 에이전트(Claude Code, Codex 등)가 따르는 규칙이다. `CLAUDE.md`는 이 파일을 불러온다.

## 프로젝트

- **FindMe**: 로그인한 사용자만 쓰는 규칙 기반 챗봇 (수도 / 행성 순서 / 화폐 질문)
- `frontend/`: React 19 + Vite + TypeScript + Tailwind v4 + shadcn/ui(new-york-v4) → `http://127.0.0.1:5173`
- `backend/`: FastAPI (`main.py`) → `http://127.0.0.1:8080`
- Supabase: 인증(Auth). 데이터 저장(DB)도 Supabase를 쓴다.

```bash
# backend (venv 활성화 후)
cd backend && python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload
# frontend
cd frontend && npm run dev
```

shadcn 컴포넌트는 직접 작성하지 않고 CLI로 추가한다: `cd frontend && npx shadcn@latest add <이름>`

## 1. 데이터 흐름 규칙 (최우선)

```
입력: 프론트엔드 ──▶ 백엔드(FastAPI) ──▶ Supabase
출력: 프론트엔드 ◀── 백엔드(FastAPI) ◀── Supabase
```

**프론트엔드는 Supabase와 직접 통신하지 않는다. 입력도 출력도 반드시 백엔드를 거친다.**
이 규칙과 충돌하는 요청을 받으면 구현하지 말고 먼저 사용자에게 알린다.

### 프론트엔드 (`frontend/`)

- 네트워크 요청은 `frontend/api.ts`의 `api()`로만 보낸다. 다른 파일에서 `fetch`, axios 등을 직접 쓰지 않는다.
- 요청 대상은 백엔드(`:8080`)뿐이다. `*.supabase.co`를 호출하지 않는다.
- `@supabase/supabase-js` 등 Supabase 클라이언트 패키지를 설치하거나 import하지 않는다.
- Supabase URL·키·토큰을 코드, `frontend/.env`, `VITE_*` 환경 변수에 두지 않는다. `VITE_*` 값은 브라우저에 그대로 노출된다.
- 토큰을 `localStorage`, `sessionStorage`, 자바스크립트 변수에 저장하지 않는다. 로그인 상태는 백엔드가 설정한 httpOnly 쿠키로만 유지한다.

### 백엔드 (`backend/main.py`)

- Supabase 호출은 백엔드에서만 한다. 주소와 키는 `backend/.env`의 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`에서 읽는다. 관리자 이메일은 같은 파일의 `ADMIN_EMAIL`에서 읽는다.
- 인증 호출은 기존 `auth_request()`를 쓴다. DB 호출(`/rest/v1/...`)이 필요해지면 같은 방식의 함수를 하나 두고 그 함수로만 호출한다.
- 사용자 데이터를 읽고 쓸 때는 로그인한 사용자의 access token(쿠키)을 `Authorization: Bearer`로 보내 Supabase RLS가 적용되게 한다. RLS를 우회하는 `service_role`(secret) 키는 쓰지 않는다.
- 입력은 Pydantic 모델로 검증한 뒤 Supabase로 보낸다.
- 출력은 프론트에 필요한 필드만 골라서 돌려준다. Supabase 응답 원문, 토큰, 내부 에러 메시지를 그대로 넘기지 않는다.
  예: `/login`은 토큰을 쿠키에 담고 본문으로는 `{"email": ..., "is_admin": ...}`만 반환한다.
- 새 엔드포인트를 만들 때:
  - 사용자 데이터를 다루면 `Depends(current_user)`를 건다.
  - 상태를 바꾸는 POST에는 `Depends(require_frontend)`를 건다.
  - 관리자 전용이면 `current_user`의 이메일을 `is_admin()`으로 확인하고, 아니면 403을 낸다. 프론트에서 화면을 숨기는 것만으로 막지 않는다.
  - 프론트 주소가 바뀌면 `FRONTEND_ORIGINS`도 같이 고친다.
- OAuth(Google 로그인 등)처럼 리다이렉트가 필요한 기능도 시작과 콜백을 백엔드 엔드포인트가 처리하고, 토큰은 백엔드가 쿠키로 설정한다.

### 현재 엔드포인트

| 경로 | 하는 일 | Supabase 호출 |
|---|---|---|
| `POST /login` | 이메일·비밀번호 로그인, 토큰을 httpOnly 쿠키로 설정, 본문은 이메일과 관리자 여부 | `/auth/v1/token` |
| `GET /me` | 쿠키 토큰으로 로그인 사용자와 관리자 여부 확인 | `/auth/v1/user` |
| `POST /logout` | 세션 종료, 쿠키 삭제 | `/auth/v1/logout` |
| `POST /chat` | 규칙 기반 답변 (로그인 필요) | 인증 확인만 |
| `GET /titanic` | 타이타닉 대시보드 통계 4칸 (지금은 값이 모두 0, 로그인 불필요) | 없음 |

엔드포인트를 추가하거나 바꾸면 이 표도 고친다.

### 규칙 확인

프론트엔드나 백엔드의 데이터 흐름을 건드린 작업은 끝내기 전에 저장소 루트에서 실행한다.

```bash
# 1) 프론트에 Supabase 직접 접근이 없어야 함 → 출력 없음
grep -rnE "supabase\.co|@supabase/|/auth/v1|/rest/v1|SUPABASE_|sb_publishable|sb_secret" frontend --include=*.ts --include=*.tsx --include=*.html --include=*.json --exclude-dir=node_modules --exclude=package-lock.json

# 2) fetch는 api.ts에만 있어야 함 → frontend/api.ts 한 줄만 출력
grep -rn "fetch(" frontend --include=*.ts --include=*.tsx --exclude-dir=node_modules

# 3) VITE_ 환경 변수가 없어야 함 → 출력 없음
grep -rn "VITE_" frontend --include=*.ts --include=*.tsx --exclude-dir=node_modules
```

하나라도 기대와 다르면 작업을 끝내지 말고 고친다.

## 2. 작업 원칙 (카파시 가이드라인)

Andrej Karpathy가 지적한 LLM 코딩의 흔한 실수를 줄이기 위한 원칙이다. 속도보다 신중함을 우선한다. 아주 사소한 작업은 판단에 맡긴다.

### 2-1. 코딩 전에 생각하기

가정하지 않는다. 헷갈림을 숨기지 않는다. 트레이드오프를 드러낸다.

- 가정을 명시한다. 확실하지 않으면 묻는다.
- 해석이 여러 개면 조용히 하나를 고르지 말고 제시한다.
- 더 단순한 방법이 있으면 말한다. 필요하면 반대 의견을 낸다.
- 불분명하면 멈추고, 무엇이 헷갈리는지 말하고, 묻는다.

### 2-2. 단순함 우선

문제를 푸는 최소한의 코드만 쓴다. 추측해서 미리 만들지 않는다.

- 요청받지 않은 기능을 넣지 않는다.
- 한 번만 쓰는 코드를 추상화하지 않는다.
- 요청받지 않은 "유연성"이나 "설정 가능성"을 넣지 않는다.
- 일어날 수 없는 상황에 대한 에러 처리를 넣지 않는다.
- 200줄로 썼는데 50줄로 가능하면 다시 쓴다.

"시니어 엔지니어가 보면 과하다고 할까?" 그렇다면 줄인다.

### 2-3. 수술하듯 변경

필요한 곳만 건드린다. 내가 만든 흔적만 정리한다.

- 주변 코드, 주석, 포맷을 "개선"하지 않는다.
- 고장 나지 않은 것을 리팩터링하지 않는다.
- 내 방식과 달라도 기존 스타일을 따른다.
- 관련 없는 죽은 코드를 발견하면 알리기만 하고 지우지 않는다.
- 내 변경 때문에 안 쓰게 된 import, 변수, 함수만 지운다.

기준: 바뀐 모든 줄이 사용자의 요청으로 바로 이어져야 한다.

### 2-4. 목표 기반 실행

성공 기준을 정하고, 검증될 때까지 반복한다.

- "검증 추가" → 잘못된 입력에 대한 테스트를 만들고 통과시킨다.
- "버그 수정" → 버그를 재현하는 테스트를 만들고 통과시킨다.
- "리팩터링" → 전후로 테스트가 통과하는지 확인한다.

여러 단계 작업은 짧은 계획을 먼저 쓴다.

```
1. [단계] → 확인: [검증 방법]
2. [단계] → 확인: [검증 방법]
```

## 3. 검증 방법

- 프론트 타입 검사: `cd frontend && npx tsc --noEmit`
- 프론트 빌드: `cd frontend && npm run build`
- 백엔드 API: `http://127.0.0.1:8080/docs` 또는 curl. `require_frontend`가 걸린 엔드포인트는 `Origin` 헤더가 필요하다.
  ```bash
  curl -X POST http://127.0.0.1:8080/login \
    -H "Origin: http://127.0.0.1:5173" -H "Content-Type: application/json" \
    -d '{"email":"x@example.com","password":"x"}'
  # 가짜 계정이면 401이 정상, 503이면 backend/.env 문제
  ```
- 재시작이 필요한 변경:
  - `vite.config.ts`, `package.json` → 프론트 서버 재시작
  - `backend/.env` → 백엔드 재시작 (`--reload`는 `.py` 변경만 감지한다)
- 확인하지 못한 것은 "확인 못 함"이라고 그대로 보고한다.

## 4. 하지 말 것

- `.env` 파일을 커밋하거나 그 값을 출력하지 않는다.
- 커밋과 푸시는 사용자가 요청할 때만 한다.
