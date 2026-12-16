# 피처 작업 규칙

피처 작업 모듈(`backend/launcher/feature/`)과 그 화면(`/titanic/features/upload`)에서 작업할 때 적용한다.

- 충돌하면 `CLAUDE.md`가 우선한다.
- 전처리, 피처, 데이터 누수, 평가 원칙은 `.claude/rules/machine-learning.md`를 따른다. 이 문서에는 이 모듈에서 추가로 지킬 것과 결정 기록만 둔다.
- 타이타닉에서 정한 피처, 결측 규칙, 인코딩을 이 모듈에 그대로 옮기지 않는다(machine-learning.md 12절).

## 1. 구조와 흐름

```
화면 /titanic/features/upload (frontend/components/file-upload.tsx)
  → lib/api.ts의 api("/feature/upload", FormData)
  → POST /feature/upload (controller) → FeatureService.save_upload() → data/<파일 이름>
```

| 파일 | 책임 |
|---|---|
| `controller/feature_controller.py` | 라우터 `/feature`. 입력 검사(확장자), 서비스 호출, 응답 반환만 한다 |
| `service/feature_service.py` | 파일 저장. 앞으로 생길 읽기, 검증, 전처리, 한글 열 → 영어 키 매핑도 여기서 한다 |
| `model/feature_model.py` | Pydantic 응답 모델 `UploadResult`. `FeatureModel`은 빈 자리다 |
| `data/` | 업로드한 원본 파일 (`cctv_in_seoul.csv`, `pop_in_seoul.xls`) |

- `main.py`가 라우터 전체에 `require_frontend`를 건다. 새 엔드포인트도 `Origin` 헤더가 있어야 하므로 curl로 확인할 때 `-H "Origin: http://127.0.0.1:5173"`을 넣는다.
- 화면 주소는 `/titanic/...` 아래에 있지만 모듈은 타이타닉과 별개다. 주소를 옮기려면 먼저 사용자에게 묻는다.
- `FeatureModel` 빈 클래스와 `GET /feature`의 자리 표시 응답은 나중에 채울 자리다. 버그로 보고 고치거나 지우지 않는다.

## 2. 지킬 것

### 원본 파일

- `data/`의 파일은 원본이다. 전처리 결과를 원본 파일에 덮어쓰지 않는다. 결과를 파일로 남겨야 하면 이름과 위치를 사용자와 정한다.
- 지금은 같은 이름으로 다시 업로드하면 원본이 덮어써진다. 원본 보존 방식이 필요해지면 사용자와 정한다.
- 저장할 때 `Path(file.filename or "").name`으로 경로를 떼어 낸다. `data/` 밖에 쓰는 것을 막는 처리이므로 빼지 않는다.
- 허용 확장자(`.csv`, `.xls`)는 `feature_controller.py`와 `file-upload.tsx` 두 곳에서 검사한다. 바꾸면 두 곳을 함께 고친다.

### 운영 (Vercel)

- `backend/launcher/feature/data/`는 `.gitignore` 대상이라 저장소와 배포에 없다. `data/` 파일을 읽는 API는 로컬에서만 동작하고, 운영에서는 파일이 없어 실패한다.
  - 운영에서 쓸 데이터는 커밋할지(`backend/titanic/data`처럼), Supabase에 저장할지(`backend/`가 호출) 사용자와 정한다.
- Vercel 서버리스 함수는 `/tmp` 밖에 파일을 쓸 수 없다. 그래서 `POST /feature/upload`는 운영에서 실패할 수 있다. 운영 동작은 아직 확인하지 않았다.

### 라이브러리

- `.xls`를 pandas로 읽으려면 엔진 패키지가 필요한데 venv에 없다.
  - pandas 3.1.2는 `.xls`를 기본으로 `xlrd`로 읽고, `xlrd`가 없으면 `python-calamine`으로 넘어간다. 둘 다 설치돼 있지 않다(`openpyxl`은 `.xlsx` 전용이라 `.xls`를 못 읽는다).
  - 설치는 사용자 승인을 받은 뒤 한다. 운영에서도 쓰면 `backend/requirements.txt`에 넣는다.
  - 설치 대신 사용자가 CSV로 바꿔 올리는 방법도 함께 제시한다.

### API 키와 응답

- 원본 열 이름이 한글이다(`기관명`, `소계`, `2013년도 이전` 등). API 응답 키로 쓰지 않는다.
- 영어 snake_case 키로 바꾸는 매핑은 Service에서 하고, 정한 이름을 3절의 매핑 표에 기록한다.
- 응답 모델은 `model/feature_model.py`의 Pydantic 모델과 프론트 TypeScript 타입을 같은 필드명으로 둔다(`UploadResult`처럼).
- 엔드포인트를 추가하거나 바꾸면 `CLAUDE.md`의 엔드포인트 표를 고친다.

### 두 파일을 합칠 때

- 합치기 전에 구 이름 표기가 두 파일에서 같은지, 구가 아닌 행(합계 등)이 섞여 있지 않은지 검증한다.
- 합친 뒤 행 수가 25개 구와 맞는지 확인하고, 맞지 않으면 빠진 구를 보고한다. 조용히 버리지 않는다.

## 3. 데이터 기록

2026-12-16에 확인했다.

### `cctv_in_seoul.csv`

- 25행(서울 25개 구) × 6열이다. 결측 0개, `기관명` 중복 0개다.
- 열: `기관명`(문자열, 구 이름), `소계`, `2013년도 이전`, `2014년`, `2015년`, `2016년`(모두 정수).
- **`소계`가 연도 열 합계와 다르다.** 25개 구 모두 `소계`가 연도 네 열의 합보다 작다(차이 27~617).
  - 예: 강남구 `소계` 2780, 연도 합 3238. 강서구 884, 911. 관악구 1496, 2109.
  - 왜 다른지는 출처를 확인하지 않았다. 어느 값을 쓸지 사용자와 정하기 전에는 `소계`를 다시 계산해 덮어쓰지 않는다.

### `pop_in_seoul.xls`

- 실제 엑셀 97-2003(OLE2) 형식이다(파일 시그니처 `D0 CF 11 E0`).
- 읽을 패키지가 없어서 열 구조, 행 수, 결측은 확인하지 못했다.

### 한글 열 → 영어 키 매핑

아직 정하지 않았다. 정하면 여기에 `원본 열 | API 키 | 자료형` 표로 기록한다.

## 4. 아직 정하지 않은 것

아래 항목은 사용자와 정한 뒤 추가하고, 임의로 만들지 않는다.

- **문제 정의**: 이 데이터로 무엇을 분석하거나 예측하는지(machine-learning.md 11절 1단계).
- **영어 키 매핑**: 두 파일의 한글 열 이름을 어떤 영어 키로 바꿀지.
- **`소계`와 연도 합**: 어느 값을 CCTV 대수로 쓸지.
- **`.xls` 읽기**: 패키지를 설치할지(`python-calamine` 또는 `xlrd`), CSV로 바꿀지.
- **운영 데이터 위치**: 커밋, Supabase 저장, 로컬 전용 중 무엇으로 할지.
