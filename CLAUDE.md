@AGENTS.md



KDT 강의를 듣는데, AI로 빅데이터 처리하는 시스템을 배우고 있어 6개월 내에 실제 동작하는 에이전트를 만들 거야 Paulrs.Rs닷컴과 사주 서비스를 런칭할 거야 에이전트 이름은 FindMe이고 PaulRs.com에서 서비스 하게 할거야
아키텍처는 프론트 (Nextjs), 백엔드(Fastapi) AI서버(AWS)에서 제공하고 어플은 (Flutter)로 구성할 거야
내부 구조는 클린아키텍처 + DDD 구조이고
DB는 postgreSQL을 사용할 거야
작업 마감은 2027년 5월 30일 까지 해서 배포할 거야
이 기간동안은 이 지침대로 맥락을 유지해줘

STEP 01 · Python·SQL·데이터분석

Python 기초 문법, 함수·람다·모듈·클래스, RESTful API 설계와 FastAPI 구축 실습
SQL: DDL·DML, 정렬·필터링·그룹화·집계, 조인
데이터 분석 I: Numpy, Pandas, 데이터 수집과 로딩
데이터 분석 II: 통계 기초, 전처리, 회귀·분류 분석

STEP 02 · 데이터 분석 활용·심화

AI Agent: LangChain Tool Calling, LangGraph(상태 그래프·분기), ReAct Agent
RAG: MemorySaver, Adaptive RAG, Self RAG, HITL(사람이 중간에 개입하는 방식)
Spark로 분산 저장과 병렬 검색
사례(Case Study) 중심 빅데이터 분석 실습

STEP 03 · 클라우드 기반 데이터 처리·분석·시각화

클라우드 개요, 분산 저장, 배치·실시간 처리 도구
데이터 파이프라인 구축, 회귀·예측 분석
자연어·이미지·추천 데이터 처리와 시각화
대시보드 리포트, Workflow·스케줄 기반 자동화

STEP 04 · 기업 맞춤형 서비스 기획·설계

팀 단위 빅데이터 분석 서비스 기획 프로젝트
자료 조사와 벤치마킹, 시나리오 작성, 요구사항 도출, WBS, 프로토타입 개발

STEP 05 · 클라우드 내 데이터 분석 실무

요구사항에 맞춘 데이터 수집, 전처리, EDA, 검증
파이프라인 구축, 대시보드와 리포트 작성

STEP 06 · 최종 데이터 분석 프로젝트

문제 정의와 계획 수립
데이터 수집, 라벨링, 전처리, EDA
모델 개발과 튜닝, 파이프라인 구축, 결과 평가

앞으로 6개월간 내가 배워야 할 것들이야 관련된 질문하면 이 지침에 맞게 얘기해줘

모든 작업 내용은 한글로 말할 것 필수

## 기술 스택 및 코드 품질 불변 규칙

### 표준 기술 스택

- Framework: Next.js App Router
- Language: TypeScript
- UI: shadcn/ui
- CSS: Tailwind CSS
- Global State: Zustand
- Icon: Lucide React
- Backend: FastAPI
- Database / Auth: Supabase
- Package Manager: npm
- Linter: ESLint

### 기존 코드 리팩터링

- 기존 React/Vite 기반 프론트엔드를 Next.js App Router 기반으로 전환한다.
- 표준 기술 스택과 일치하지 않는 기존 코드는 리팩터링한다.
- 기존 UI 컴포넌트는 shadcn/ui와 Tailwind CSS 기반으로 전환한다.
- 클라이언트 전역 상태는 Zustand로 통합한다.
- 역할이 중복되는 기존 라이브러리는 대체 후 제거한다.
- 기존 서비스의 기능과 비즈니스 로직은 유지한다.
- FastAPI를 통한 Supabase 단일 게이트웨이 구조는 반드시 유지한다.
- 본 리팩터링은 외과적 수정 원칙(아래 "2-3. 수술하듯 변경")의 승인된 예외로 적용하되, 전환에 필요한 범위만 변경한다.

### 의존성 통제

- 표준 기술 스택을 임의로 변경하지 않는다.
- 기존 표준 라이브러리와 컴포넌트를 우선 재사용한다.
- 표준 기술 스택으로 전환하는 데 필요한 의존성 설치 및 제거는 허용한다.
- 그 외 신규 라이브러리 설치 및 버전 변경은 사용자 승인을 받는다.
- shadcn/ui 공식 필수 의존성은 허용한다.
- MUI, Ant Design, Chakra UI, Bootstrap, Redux, Jotai, Recoil, MobX, styled-components 등 표준 기술과 역할이 중복되는 라이브러리의 설치 및 사용을 금지한다.

### 코드 품질 통제

- TypeScript strict 모드를 강제한다.
- 명시적 any 및 타입 검사 우회를 금지한다.
- ESLint Error 0, Warning 0을 강제한다.
- eslint-disable, @ts-ignore, @ts-nocheck 사용을 금지한다.
- 미사용 변수 및 import를 제거한다.
- React Hooks 규칙을 엄격하게 준수한다.
- ESLint 검사 대상에서 소스 파일을 임의로 제외하지 않는다.
- 오류 해결을 목적으로 검사 규칙을 완화하거나 비활성화하지 않는다.
- 하네스 및 품질 검증 설정을 사용자 승인 없이 변경하지 않는다.

### Next.js 개발 규칙

- Server Component를 우선 사용한다.
- 필요한 경우에만 Client Component를 사용한다.
- 지역 상태는 React 기본 기능으로 관리한다.
- 클라이언트 전역 상태는 Zustand로 관리한다.
- 모든 업무 데이터 및 인증 요청은 FastAPI를 경유한다.
- Next.js 내부에 FastAPI의 비즈니스 로직을 중복 구현하지 않는다.

### 작업 완료 검증

1. 미승인 의존성 및 금지 라이브러리 검사
2. ESLint Error 0, Warning 0 검사
3. TypeScript 타입 검사
4. Production Build 검사
5. 기존 기능 및 API 연동 회귀 검사

- 모든 검증을 통과해야 작업 완료로 판단한다.
- 검증하지 못한 항목은 사유와 함께 보고한다.
- 설정을 수정하여 코드를 통과시키지 않는다.
- 코드를 수정하여 설정을 통과시킨다.

## 프로젝트

- **FindMe**: 로그인한 사용자만 쓰는 규칙 기반 챗봇 (수도 / 행성 순서 / 화폐 질문)
- `frontend/`: Next.js 16(App Router) + React 19 + TypeScript + Tailwind v4 + shadcn/ui(new-york-v4) + zustand → `http://127.0.0.1:5173`
  - `app/`: 주소별 `<주소>/page.tsx`, 전체 틀 `layout.tsx`, 테마 `globals.css`, 로그인 확인·로그인 필요한 화면 막기 `app-shell.tsx`
  - `components/`: 화면 조각(메뉴 줄, 채팅, 대시보드 등), `components/ui/`: shadcn 컴포넌트
  - `lib/`: 백엔드 호출 `api.ts`, 여러 화면이 같이 쓰는 상태는 zustand 스토어(`user-store.ts`)
  - 상태가 없는 화면은 서버 컴포넌트로 두고, 훅·브라우저 기능을 쓰는 파일에만 `"use client"`를 붙인다. 스타일은 Tailwind 클래스와 `globals.css` 테마 변수로만 쓴다(별도 CSS 파일·인라인 스타일 없음).
- `backend/`: FastAPI (`main.py`) → `http://127.0.0.1:8080`
- `saju/`: 사주 서버 FastAPI (`main.py`) → `http://127.0.0.1:8081`, 배포는 Vercel 별도 프로젝트(Root Directory `saju`) + `saju.paulrs.com`. 현재는 `GET /health`만 있음. Supabase를 직접 호출하지 않는다(Supabase 게이트웨이는 `backend/`뿐).
- Supabase: 인증(Auth). 데이터 저장(DB)도 Supabase를 쓴다.

```bash
# backend (venv 활성화 후)
cd backend && python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload
# saju (venv 활성화 후)
cd saju && python -m uvicorn main:app --host 127.0.0.1 --port 8081 --reload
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

- 네트워크 요청은 `frontend/lib/api.ts`의 `api()`로만 보낸다. 다른 파일에서 `fetch`, axios 등을 직접 쓰지 않는다.
- 요청 대상은 백엔드뿐이다. `api()`는 같은 주소의 `/api/...`로 보내고, `next.config.ts`의 rewrites가 백엔드로 넘긴다. 백엔드 주소는 서버 전용 환경 변수 `BACKEND_URL`(없으면 `http://127.0.0.1:8080`, Vercel에서는 프론트 프로젝트 환경 변수, 빌드 시점에 읽음). `*.supabase.co`를 호출하지 않는다.
- `@supabase/supabase-js` 등 Supabase 클라이언트 패키지를 설치하거나 import하지 않는다.
- Supabase URL·키·토큰을 코드, `frontend/.env`, `NEXT_PUBLIC_*` 환경 변수에 두지 않는다. `NEXT_PUBLIC_*` 값은 브라우저에 그대로 노출된다.
- 토큰을 `localStorage`, `sessionStorage`, 자바스크립트 변수에 저장하지 않는다. 로그인 상태는 백엔드가 설정한 httpOnly 쿠키로만 유지한다.

### 백엔드 (`backend/main.py`)

- Supabase 호출은 백엔드에서만 한다. 주소와 키는 `backend/.env`의 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`에서 읽는다. 관리자 이메일은 같은 파일의 `ADMIN_EMAIL`에서 읽는다. 메일 보내기(Resend) API 키는 같은 파일의 `RESEND_API_KEY`에서 읽는다(운영은 Vercel 백엔드 프로젝트 환경 변수). 관리자 메일함(Resend 받은편지함) 읽기·쓰기 키는 같은 파일의 `RESEND_INBOX_API_KEY`(Full access, 누구나 쓰는 메일 보내기 키와 따로)에서 읽는다(운영도 같은 이름으로 Vercel 백엔드 프로젝트 환경 변수).
- 인증 호출은 기존 `auth_request()`를 쓴다. DB 호출(`/rest/v1/...`)이 필요해지면 같은 방식의 함수를 하나 두고 그 함수로만 호출한다.
- 사용자 데이터를 읽고 쓸 때는 로그인한 사용자의 access token(쿠키)을 `Authorization: Bearer`로 보내 Supabase RLS가 적용되게 한다. RLS를 우회하는 `service_role`(secret) 키는 쓰지 않는다.
- 입력은 Pydantic 모델로 검증한 뒤 Supabase로 보낸다.
- 출력은 프론트에 필요한 필드만 골라서 돌려준다. Supabase 응답 원문, 토큰, 내부 에러 메시지를 그대로 넘기지 않는다.
  예: `/login`은 토큰을 쿠키에 담고 본문으로는 `{"email": ..., "is_admin": ...}`만 반환한다.
- 새 엔드포인트를 만들 때:
  - 사용자 데이터를 다루면 `Depends(current_user)`를 건다.
  - 상태를 바꾸는 POST에는 `Depends(require_frontend)`를 건다.
  - 관리자 전용이면 `current_user`의 이메일을 `is_admin()`으로 확인하고, 아니면 403을 낸다. 프론트에서 화면을 숨기는 것만으로 막지 않는다. 라우터째로 걸 때는 `main.py`의 `require_admin`을 쓴다.
  - 프론트 주소가 바뀌면 `FRONTEND_ORIGINS`도 같이 고친다.
- OAuth(Google 로그인 등)처럼 리다이렉트가 필요한 기능도 시작과 콜백을 백엔드 엔드포인트가 처리하고, 토큰은 백엔드가 쿠키로 설정한다.

### 현재 엔드포인트

| 경로 | 하는 일 | Supabase 호출 |
|---|---|---|
| `POST /login` | 이메일·비밀번호 로그인, 토큰을 httpOnly 쿠키로 설정, 본문은 이메일과 관리자 여부 | `/auth/v1/token` |
| `GET /me` | 쿠키 토큰으로 로그인 사용자와 관리자 여부 확인 | `/auth/v1/user` |
| `POST /logout` | 세션 종료, 쿠키 삭제 | `/auth/v1/logout` |
| `GET /auth/google?origin=` | 구글 간편 로그인 시작: `origin`(프론트 주소, `FRONTEND_ORIGINS`에 없으면 400)으로 돌아오도록 Supabase 구글 로그인으로 302. PKCE 확인값은 httpOnly 쿠키 `naebiseo_google_verifier`(10분)에만 두고 Supabase에는 해시만 보냄. `prompt=select_account`로 구글 계정 선택 창을 매번 띄움. 로그인 화면 "Google로 로그인" 버튼이 페이지 이동으로 부름 | `/auth/v1/authorize` (브라우저 이동) |
| `GET /auth/callback?code=` | 구글 간편 로그인 콜백: `code`와 확인값 쿠키로 토큰을 받아 `/login`과 같은 쿠키(`naebiseo_access`)를 설정하고 `/login`으로 302(로그인됐으면 화면이 `/ai`·`/admin`으로 옮김). 취소·실패·확인값 없음도 `/login`으로 302(쿠키 없음). Supabase 대시보드 Redirect URLs에 `<프론트 주소>/api/auth/callback`이 있어야 함 | `/auth/v1/token?grant_type=pkce` |
| `POST /chat` | 규칙 기반 답변 (로그인 필요) | 인증 확인만 |
| `GET /titanic` | 타이타닉 대시보드 통계 4칸 `{key, value}` (한글 라벨은 프론트가 key로 붙임) (학습·테스트 데이터 수, 학습 데이터 생존자 수·생존율을 `train.csv`·`test.csv`에서 계산, 로그인 불필요) | 없음 |
| `GET /titanic/fortune?pclass=1~3` | 타이타닉 사주: `members.csv` 회원 5명이 그 등급에 탔다면의 생존 확률 `survived`(true/false) 포함 (성별·등급·나이대가 비슷한 `train.csv` 탑승자의 생존율, 로그인 불필요) | 없음 |
| `GET /titanic/predict?sex=male&age=24&pclass=1` | 나의 생존 가능성 예측: 입력한 성별(male·female)·나이(0~100)·등급(1~3)의 생존 확률 (사주와 같은 계산, 로그인 불필요). 화면의 생존 예측은 `POST /predict`(학습된 모델)를 씀 | 없음 |
| `GET /titanic/features` | 피처 엔지니어링 표: `train.csv` 피처 11개(Survived 제외)의 `data_type`·`measurement_scale`·결측(`missing_count`·`missing_rate`)·IQR 이상치(`outlier_count`와 경계 `outlier_low`·`outlier_high`, 실수 열만)와 처리 방법 후보 `missing_options`·`outlier_options`, 추천 선택 포함 여부 `recommended` (로그인 불필요) | 없음 |
| `POST /titanic/preprocess` | 전처리 적용: 본문 `{excluded_columns, pclass_scale(ordinal·nominal), missing_choices[{column, method}], outlier_choices[{column, method}]}`을 `train.csv` 전체에 적용한 결과 표(`columns`, `rows[{passenger_id, values, changed_columns}]`)와 요약(`before_count`·`after_count`·`feature_scales`·`filled_values`·`filled_count`·`clipped_count`). 그 피처에 없는 처리 방법이면 400. 서버에 저장하지 않고 학습에도 쓰지 않음(확인용), 상태를 바꾸지 않아 `require_frontend` 없음, 로그인 불필요 | 없음 |
| `GET /titanic/scores` | 알고리즘 성능 비교: 등록된 학습 전략별 5겹 교차검증 평균 정확도 `accuracy`(%)·표준편차 `accuracy_std`(%p), 평균 높은 순. 미리 저장한 `titanic/data/model_scores.json`만 읽고 요청 중에 학습하지 않음(다시 만들기: `backend`에서 `python -m titanic.evaluate_titanic`, 로그인 불필요) | 없음 |
| `POST /predict` | 05 생존 예측(화면 "생존 예측하기"): 본문 `{sex(male·female), age(0~100 정수), pclass(1~3)}`을 미리 학습해 저장한 모델(`titanic/data/predict_model.joblib`, 등급·성별·나이 3개 피처)로 예측해 `{survived, survival_rate(%), model_name}` 반환. 잘못된 입력은 422, 모델 파일이 없으면 503. 요청 중에 학습하지 않고 모델은 첫 요청 때 한 번 불러옴(다시 만들기: `backend`에서 `python -m titanic.train_predict_model` 후 서버 재시작). 상태를 바꾸지 않아 `require_frontend` 없음, 로그인 불필요 | 없음 |
| `GET /feature` | 피처 작업 모듈 자리 표시 응답 `{message}` (`launcher/feature`, 라우터 전체에 `require_frontend`가 걸려 `Origin` 필요) | 없음 |
| `POST /feature/upload` | 피처 작업 파일 업로드: 폼 필드 `file`의 CSV·XLS·XLSX 하나를 `backend/launcher/feature/data`에 같은 이름으로 저장(있으면 덮어씀), 본문은 `{filename, size, preview, preview_error}`. `preview`는 저장한 파일을 머리글 짐작 없이 그대로 읽은 미리보기 `{sheet_name, sheet_count, row_count, column_count, columns(A·B·C…), rows(앞 100행, 빈 칸 null)}`(엑셀은 첫 번째 시트, `python-calamine`). 읽지 못하면 저장은 성공(200)으로 두고 `preview`는 null, `preview_error`에 안내 문구. [12/17] 서울 CCTV 자료(열린데이터광장 5대 범죄·등록인구 통계표, CCTV 설치현황 .xlsx)로 알아보면 모델이 읽는 모양으로 바꿔 `backend/launcher/seoul/data`의 `crime.csv`·`population.csv`·`cctv.xlsx`를 바꾸고 `seoul_dataset {dataset, saved_as}`로 알려 줌(`GET /seoul/indicators`에 바로 반영). 바꾸기 전에 모델로 읽어 보아 기준 연도(CCTV·인구 2025, 범죄 2021)·25개 구가 없으면 기존 파일을 그대로 두고 `seoul_error`에 이유. 서울 자료가 아니면 둘 다 null (CSV·XLS·XLSX가 아니면 400, `require_frontend`, 로그인 불필요) | 없음 |
| `GET /feature/files` | 업로드된 파일 목록: `backend/launcher/feature/data`에 저장된 파일 `[{filename, size(바이트), uploaded_at(마지막 저장 시각, UTC)}]`, 최근에 저장한 것부터. 폴더가 없으면(운영 서버 등) 빈 목록. 상태를 바꾸지 않고 브라우저는 같은 주소 GET에 `Origin`을 붙이지 않아서 `require_frontend` 없이 별도 라우터(`read_router`)로 연결, 로그인 불필요 | 없음 |
| `GET /seoul/indicators` | 서울 CCTV 05 자치구별 지표: `backend/launcher/seoul/data`의 CCTV·범죄·인구를 구 이름으로 합쳐(04 병합) `cctv_per_1000`·`crime_per_10000`·`arrest_rate`(%)와 치안 수요 점수 `need_score`(발생률 40%·CCTV 부족도 30%·인구 20%·검거율 보완 10%, 각 지표 min-max)를 붙인 `{cctv_year, crime_year, population_year, weights, districts[25, rank 순]}`. 기준 연도는 CCTV·인구 2025, 범죄 2021. 요청마다 파일을 읽어 계산하고 pandas는 이때 불러옴. 데이터 파일이 없거나 형식이 맞지 않으면 503. 조회만 해서 `require_frontend` 없음, 로그인 불필요 | 없음 |
| `GET /seoul/map` | 서울 CCTV 09 지도(화면 `frontend/app/seoul-cctv/seoul-map.tsx`): `derived_data/_merge.csv`와 `geo_data/seoul.json`을 구 이름으로 합친 25개 구 `[{district, crime_count, arrest_count, crime_per_10k, cctv_count, population, station_lat, station_lng, boundary([경도, 위도] 목록)}]`. 교수님 코드와 같음(키 이름 `crime_per_10k`, 파일을 읽지 못하면 500). 다른 곳은 하나: pandas를 요청 때 불러옴(`import main`이 pandas를 불러오지 않는다는 기존 테스트 때문). 조회만 해서 `require_frontend` 없음, 로그인 불필요 | 없음 |
| `POST /seoul/allocation` | 서울 CCTV 09 검거율 최대화 배분(화면 `frontend/app/seoul-cctv/simulation-form.tsx`, 교수님 c68fd6b와 같은 계산): 본문 `{year(1~9999), total(1 이상), minimum(0 이상), maximum(1 이상), strategy(equal·proportional·weighted·greedy·integer_programming·genetic), objective(log_regression·arrest_gap·linear_regression, 없으면 log_regression)}` → `SeoulService`(Facade)가 `AllocationBuilder`로 조건을 묶고(25개 구 `_merge.csv` + 배분 기준 효과) 전략으로 배분한 뒤 검증기 3개(총량 → 지역별 제약 → 형평성 15% 이하)를 돌려 `{year, total, minimum, maximum, strategy, current_arrest_rate, expected_arrest_rate, districts[{district, current_cctv, added_cctv, current_arrest_rate, expected_arrest_rate}], objective, checks[{name(budget·constraint·fairness), passed, message}]}` (objective·checks는 교수님에게 없음). 배분 기준(탐욕·정수계획법·유전 알고리즘이 효과 합을 최대화): log_regression 교수님 로그 회귀(검거율 = a + b·ln(인구 1천 명당 CCTV)로 본 예상 추가 검거) / A arrest_gap 검거율 보완(낮은 구 우선) / B linear_regression 선형 회귀(1대당 예상 추가 검거, 100% 이상 구는 0). 균등·비례(범죄 건수)·가중치(05 치안 수요 점수)는 기준과 상관없음. 예상 검거율(%)은 기준과 상관없이 로그 회귀로 계산. 정수계획법은 scipy `milp`(요청 때 불러옴, 기본 조건에서 20초 넘게 걸림), 유전 알고리즘은 시드 42. 최소>최대·목표가 25×최소~25×최대 밖·선형 회귀 기울기가 0 이하이면 400(안내 문구), 형식이 틀리면 422, 데이터를 읽지 못하면 500. 계산만 하고 저장하지 않아 `require_frontend` 없음, 로그인 불필요 | 없음 |
| `POST /send-email` | 메일 보내기(화면: 푸터 아이콘 줄 마지막 메일 아이콘 → `frontend/components/mail-dialog.tsx`, 교수님 프롬프트대로 `main.py`에 직접 정의하고 검증·발송은 `launcher/mail/service/mail_service.py`): multipart 폼 `reply_to`(회신받을 이메일, 공백·줄바꿈 없는 형식, 254자 이하)·`message`(1~5000자, 앞뒤 공백 제거)·`files`(선택, 최대 3개, 이미지 jpg·jpeg·png·gif·webp 또는 pdf·txt·doc·docx·hwp·hwpx, 합계 4MB 이하)를 Resend 메일 API로 `FindMe 문의 <noreply@paulrs.com>` → `findme@paulrs.com`(Cloudflare 이메일 라우팅이 개인 메일로 전달), Reply-To는 `reply_to`, 제목 `[FindMe 문의] <reply_to>`. 본문 `{sent}`. 형식이 틀리면 422, 첨부 개수·형식·크기는 400(안내 문구), `RESEND_API_KEY`가 없으면 503, Resend 연결 실패·거절은 502(거절 이유는 서버 로그에만). Resend에 `paulrs.com` 도메인이 인증돼 있어야 실제로 보내짐. 누구나 쓸 수 있어 `require_frontend`, 로그인 불필요, 보내기 횟수 제한은 없음 | 없음 |
| `GET /inbox/threads` | 관리자 메일함 목록(화면: 관리자 사무실 메일함 아이콘·채팅방 목록 메일함 카드 → `frontend/components/mail-inbox.tsx`): Resend 받은편지함(Inboxes) `findme@paulrs.com`의 받은 대화·보낸 대화 최근 50개 `{address, threads[{id, subject, sender, recipients, email_count, has_attachment, read, received_at, folder(inbox·sent)}]}` (최근 것부터). 메일은 Resend가 저장하고 DB에 따로 두지 않음. 관리자만(`require_admin`: 로그인 안 했으면 401, 관리자가 아니면 403). 조회라 `require_frontend` 없음(`read_router`). `RESEND_INBOX_API_KEY`가 없거나 권한이 없거나(Resend 401·403) 받은편지함이 없으면 503, Resend 연결 실패·거절은 502(거절 이유는 서버 로그에만) | 없음 |
| `GET /inbox/threads/{thread_id}` | 메일함 대화 읽기: 오래된 메일부터 `{id, subject, emails[{id, direction(inbound·outbound), sender, recipients, subject, body, attachments[{filename, size}], received_at}], reply_email_id, reply_recipients}`. `body`는 글자만(HTML 메일은 백엔드가 태그·스크립트를 지운 글자), 첨부는 이름·크기만(내려받기 없음). 답장은 마지막 메일(`reply_email_id`)에 하고, 받는 사람은 Resend 규칙대로 미리 계산(받은 메일은 회신 주소, 없으면 보낸 사람 / 보낸 메일은 그 받는 사람). `thread_id`는 UUID 모양만(아니면 422), 대화가 없으면 404. 관리자만, `require_frontend` 없음 | 없음 |
| `POST /inbox/threads/{thread_id}/read` | 메일함 대화를 읽음으로 표시 `{read}` (화면이 안 읽은 대화를 열 때 부름). 관리자만 + `require_frontend` | 없음 |
| `POST /inbox/threads/{thread_id}/reply` | 메일함 답장: 본문 `{email_id(UUID), text(1~20000자, 앞뒤 공백 제거)}` → 받은편지함 주소로 같은 대화에 답장, 본문 `{sent}`. 관리자만 + `require_frontend`, 형식이 틀리면 422 | 없음 |
| `POST /inbox/send` | 메일함 새 메일: 본문 `{to(이메일 하나), subject(1~200자, 줄바꿈 없음), text(1~20000자)}` → 받은편지함에 초안을 만든 뒤 보냄(보낸 메일도 메일함 대화로 남고 상대 답장이 같은 대화로 들어옴), 본문 `{sent}`. 관리자만 + `require_frontend`, 형식이 틀리면 422 | 없음 |

엔드포인트를 추가하거나 바꾸면 이 표도 고친다.

### 규칙 확인

프론트엔드나 백엔드의 데이터 흐름을 건드린 작업은 끝내기 전에 저장소 루트에서 실행한다.

```bash
# 1) 프론트에 Supabase 직접 접근이 없어야 함 → 출력 없음
grep -rnE "supabase\.co|@supabase/|/auth/v1|/rest/v1|SUPABASE_|sb_publishable|sb_secret" frontend --include=*.ts --include=*.tsx --include=*.mjs --include=*.json --exclude-dir=node_modules --exclude-dir=.next --exclude=package-lock.json

# 2) fetch는 api.ts에만 있어야 함 → frontend/lib/api.ts 한 줄만 출력
grep -rn "fetch(" frontend --include=*.ts --include=*.tsx --exclude-dir=node_modules --exclude-dir=.next

# 3) NEXT_PUBLIC_ 환경 변수가 없어야 함 → 출력 없음
grep -rn "NEXT_PUBLIC_" frontend --include=*.ts --include=*.tsx --include=*.mjs --exclude-dir=node_modules --exclude-dir=.next
```

하나라도 기대와 다르면 작업을 끝내지 말고 고친다.

## 데이터 매핑 및 네이밍 규칙

- 영문 키 사용 강제: 프론트엔드, 백엔드, 데이터베이스 간에 전달되는 모든 API 요청 및 응답 데이터의 키는 반드시 의미가 명확한 영어로 작성한다. 한글 키를 사용하지 않는다.
- 네이밍 컨벤션 통일: API 요청·응답 필드와 데이터베이스 컬럼은 snake_case를 사용한다. 동일한 의미의 데이터는 모든 계층에서 동일한 필드명을 사용하는 것을 원칙으로 한다.
- Service 계층 매핑 원칙: 데이터의 필드명 변환, 필드 선별, 자료형 변환, 데이터 조합 및 비즈니스 목적의 가공은 반드시 백엔드 Service 계층에서 수행한다.
- Router 역할 제한: Router는 요청 수신, Pydantic을 통한 입력 검증, Service 호출 및 HTTP 응답 반환만 담당한다. 비즈니스 로직과 데이터 매핑 로직을 직접 구현하지 않는다.
- Frontend 역할 제한: 프론트엔드는 백엔드가 정의한 API 응답 구조를 그대로 사용한다. 백엔드 데이터 구조의 불일치를 해결하기 위한 임의의 필드명 변경이나 비즈니스 데이터 가공을 금지한다. 단, 화면 표시를 위한 포맷팅은 허용한다.
- API 계약 명시: API의 요청 및 응답 구조는 Pydantic 모델과 TypeScript 타입 또는 인터페이스를 통해 명시적으로 정의한다.
- 한글 사용 범위: 한글은 화면의 레이블, 안내 문구, 사용자 입력값 등 표현 영역에서 사용하며, API 키와 데이터베이스 컬럼명으로 사용하지 않는다.
- 임의 매핑 금지: 기존 API 필드명을 임의로 변경하거나 중복 필드를 생성하지 않는다. 매핑 구조 변경이 필요한 경우 관련 Service, Pydantic 모델, TypeScript 타입을 일관되게 수정한다.
- fastapi 에서 변수명은 스네이크바 를 사용해서 한다.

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
- 프론트 린트: `cd frontend && npm run lint` (에러 0, 경고 0이어야 통과. 경고도 실패로 처리된다. 설정은 `frontend/eslint.config.mjs`)
- 백엔드 API: `http://127.0.0.1:8080/docs` 또는 curl. `require_frontend`가 걸린 엔드포인트는 `Origin` 헤더가 필요하다.
  ```bash
  curl -X POST http://127.0.0.1:8080/login \
    -H "Origin: http://127.0.0.1:5173" -H "Content-Type: application/json" \
    -d '{"email":"x@example.com","password":"x"}'
  # 가짜 계정이면 401이 정상, 503이면 backend/.env 문제
  ```
- 재시작이 필요한 변경:
  - `package.json`, `postcss.config.mjs` → 프론트 서버 재시작
  - `backend/.env` → 백엔드 재시작 (`--reload`는 `.py` 변경만 감지한다)
- 확인하지 못한 것은 "확인 못 함"이라고 그대로 보고한다.

## 4. 하지 말 것

- `.env` 파일을 커밋하거나 그 값을 출력하지 않는다.
- 커밋과 푸시는 사용자가 요청할 때만 한다.