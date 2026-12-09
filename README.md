# 작업 노트 — FindMe (내비서)

2026-12-04

## 구성
- backend: FastAPI (`backend/main.py`) → `http://127.0.0.1:8080`
- frontend: Next.js 16(App Router) + React 19 + TS + Tailwind v4 + shadcn/ui + zustand → `http://127.0.0.1:5173`
- 인증: Supabase Auth (이메일/비밀번호)
- 챗봇: 정규식 규칙 기반, 수도 / 행성 순서 / 화폐 질문만 답변

## 실행
```bash
# backend (venv 활성화 후, backend 폴더에서)
python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload

# frontend (frontend 폴더에서)
npm run dev
```

## 환경 변수 (`backend/.env`)
```
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
```
- 변수 이름은 코드의 `os.getenv("...")`와 정확히 같아야 함
- uvicorn은 .env를 자동으로 안 읽음 → `load_dotenv()` 필요
- .env는 `.gitignore`로 제외 (키 유출 방지)

## 트러블슈팅

### `/login` 503
- 원인 ① .env 변수명 불일치 (`SUPABASE_KEY` ↔ 코드는 `SUPABASE_PUBLISHABLE_KEY`)
- 원인 ② `load_dotenv()` 호출이 없었음
- 해결: 변수명 맞추고 main.py 상단에 `load_dotenv(Path(__file__).with_name(".env"))` 추가

### `/login` 401
- 계정 정보가 틀리면 정상적으로 나오는 응답
- Supabase 키가 틀려도 401이라 헷갈림 → 키는 `/auth/v1/settings`로 따로 확인
- 사용자 생성: 대시보드 Authentication → Users → Add user
  - **Auto Confirm User** 체크 (이메일 인증해야 로그인되는 설정이라)

### 8080 접속 시 404
- `/` 경로가 없어서 그런 것, 서버는 정상
- API 확인은 `/docs`, 앱 사용은 프론트(5173)로
- 프론트는 `api.ts`에서 `http://{현재 호스트}:8080`으로 호출 → 포트 바꾸면 여기도 같이

## Git

### push 거절 (`rejected ... fetch first`)
- 원인: GitHub에 기존 커밋이 있는데, 로컬은 `git init`으로 새로 시작 → 기록이 서로 연결 안 됨
- 해결: GitHub 기록 위에 로컬 파일을 새 커밋으로 올림
```bash
git fetch origin
git reset --soft origin/main   # 기준점만 이동, 파일은 그대로
git commit -m "메시지"
git push -u origin main
```
- push 전에 원격에만 있는 내용이 없는지 확인 (이번엔 `_docs/행성-RFP.md` 내용이 원격에만 있었음)
- `--force`는 원격 기록을 덮어써서 되돌릴 수 없음 → 웬만하면 쓰지 않기

### 기본 형식
새 저장소에 처음 push
```bash
git init
git add .
git commit -m "메시지"
git branch -M main
git remote add origin <저장소 URL>
git push -u origin main
```

기존 저장소에 추가 작업 push
```bash
git add .
git commit -m "메시지"
git push        # 거절되면 git pull 후 다시 push
```

- 이미 내용이 있는 저장소에서 시작할 땐 `git init` 말고 `git clone <저장소 URL>`
