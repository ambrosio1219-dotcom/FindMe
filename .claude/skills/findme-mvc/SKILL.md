---
name: findme-mvc
description: "백엔드 모듈 MVC 구조(controller·model·service) 만들기"
argument-hint: "<모듈 경로> 예: cctv, spokes/launcher/feature"
disable-model-invocation: true
---

## 기본 흐름

스킬을 부를 때 받은 인자(모듈 경로)로 `backend/` 아래에 MVC 구조를 만든다. 예: `/findme-mvc cctv` → `backend/cctv/`

```
backend/<모듈 경로>/
├── __init__.py                       # 빈 파일
├── controller/__init__.py            # 빈 파일
├── controller/<이름>_controller.py   # 라우터와 서비스 객체만
├── model/__init__.py                 # 빈 파일
├── model/<이름>_model.py             # 빈 클래스 <Pascal>Model
├── service/__init__.py               # 빈 파일
└── service/<이름>_service.py         # 빈 클래스 <Pascal>Service
```

명령은 PowerShell로, 저장소 루트(`FindMe/`)에서 시작한다. **구조만 만든다.** 엔드포인트, `main.py` 등록, 데이터 폴더, 프론트 화면, 테스트는 만들지 않는다. 아래 필수규칙(MUST)을 따른다.

## 필수규칙 (MUST)

이 스킬을 실행할 때 Claude는 아래 절차를 반드시(MUST) 따른다.

### 1. 인자 해석

1. 인자에서 `backend/` 아래 모듈 경로를 뽑는다. 아래는 모두 `cctv`로 본다.
   - `cctv`, `backend/cctv`, `backend\cctv`, `C:\dev\FindMe\backend\cctv`
   - 중첩 경로도 된다: `spokes/launcher/feature` → 폴더 `backend/spokes/launcher/feature/`, import 경로 `spokes.launcher.feature`
2. 이름과 클래스 이름을 정한다.
   - `<이름>` = 경로의 마지막 부분. 파일 이름에 쓴다 (`cctv_controller.py`).
   - `<Pascal>` = 이름을 PascalCase로 바꾼 것. 클래스 이름에 쓴다 (`cctv` → `CctvService`, `seoul_crime` → `SeoulCrimeService`).
   - `<import 경로>` = 모듈 경로를 점으로 이은 것 (`spokes/launcher/feature` → `spokes.launcher.feature`).
3. 인자가 없거나 경로를 알 수 없으면 아무것도 만들지 말고 모듈 이름을 묻는다.
4. 경로의 각 부분은 영어 소문자·숫자·밑줄(snake_case)만 쓰고 영문자로 시작해야 한다.
   - 한글, 대문자, 하이픈(`-`), 공백이 있으면 만들지 말고 snake_case 이름을 제안해 묻는다. 하이픈이 든 이름은 Python에서 import할 수 없다.
5. Python 예약어(`class`, `import` 등)나 표준 모듈·설치된 패키지와 같은 이름(`json`, `test`, `pandas`, `fastapi` 등)은 import가 꼬이므로 다른 이름을 묻는다.
6. 인자에 구조 말고 다른 요청(엔드포인트, 데이터 읽기 등)이 함께 있으면 구조를 먼저 만들고, 그 요청은 5절을 따른다.

### 2. 이미 있는지 확인

1. `backend/<모듈 경로>/`와 위 파일 7개가 있는지 확인한다.
2. 이미 있는 파일은 덮어쓰지 않는다. 없는 파일만 만든다.
   - 빈 파일과 빈 클래스는 나중에 채울 자리다. 고치거나 지우지 않는다.
3. 7개가 모두 있으면 아무것도 만들지 않고 "이미 있음"으로 보고한다.

### 3. 파일 만들기

아래 템플릿 모양으로 만든다. 2026-12-22에 기존 모듈을 모두 클린 구조로 바꿔서, 참고할 MVC 모듈은 저장소에 없다.

- 모듈 최상위 `__init__.py`, `controller/__init__.py`, `model/__init__.py`, `service/__init__.py`는 내용 없는 빈 파일로 만든다. 2026-12-21부터 기존 모듈에도 모든 폴더에 있다.
- 중첩 경로(`spokes/launcher/feature` 등)의 중간 폴더에 `__init__.py`가 없으면 그 폴더에도 빈 파일로 만든다. 단, `backend/` 폴더 자체에는 만들지 않는다. 만들면 pytest가 테스트를 `backend.spokes...` 이름으로 불러와 같은 모듈이 두 번 생긴다.
- 주석은 한글로 쓰고, 첫 줄에 `[추가 <MM/DD>]`(오늘 날짜)를 붙인다.
- 아래 템플릿의 `<이름>`, `<Pascal>`, `<import 경로>`, `<MM/DD>`를 실제 값으로 바꾼다. 그 밖의 내용은 바꾸지 않는다.

`controller/<이름>_controller.py`

```python
# [추가 <MM/DD>] <이름> 컨트롤러 = 요청을 받는 창구. 주소(/<이름>/...)와 서비스 호출만 두고, 실제 일은 <Pascal>Service에 맡긴다
# 아직 엔드포인트가 없는 자리이고, main.py에도 등록하지 않았다 (엔드포인트를 만들면 app.include_router로 등록)
from fastapi import APIRouter

from <import 경로>.service.<이름>_service import <Pascal>Service

router = APIRouter(prefix="/<이름>")
service = <Pascal>Service()
```

`service/<이름>_service.py`

```python
# [추가 <MM/DD>] <이름> 서비스 = 실제 일을 하는 곳 (데이터 읽기, 검증, 전처리, 한글 열 → 영어 키 매핑). 아직 비어 있는 자리
class <Pascal>Service:
    def __init__(self):
        pass
```

`model/<이름>_model.py`

```python
# [추가 <MM/DD>] <이름> 모델 = 데이터 모양을 정하는 곳 (API 응답은 Pydantic 모델로, 키는 영어 snake_case). 아직 비어 있는 자리
class <Pascal>Model:
    def __init__(self):
        pass
```

### 4. 확인

`<...>`를 실제 값으로 바꿔 `backend` 폴더에서 실행한다.

```powershell
$py = "$(conda info --base)\envs\venv\python.exe"
Set-Location backend
& $py -c "from <import 경로>.controller.<이름>_controller import router, service; from <import 경로>.model.<이름>_model import <Pascal>Model; print('OK', router.prefix)"
& $py -c "import main; print('import main OK')"
```

1. 두 명령이 모두 성공해야 끝난다. 실패하면 원인을 고치고 다시 확인한다.
2. `import main`이 실패한 채로 두지 않는다. 운영(Vercel)에서 백엔드 API 전체가 500이 된다.

### 5. 요청할 때만 하는 것

이 스킬은 구조만 만든다. 아래는 사용자가 요청할 때만 하고, 할 때는 `AGENTS.md` 규칙을 따른다.

- **엔드포인트**
  - Router는 입력 검증, 서비스 호출, 응답 반환만 한다. 데이터 가공과 필드 매핑은 Service에서 한다.
  - 응답 구조는 `model/`에 Pydantic 모델로 정의하고, 키는 영어 snake_case로 쓴다.
- **`main.py` 등록**
  - `from <import 경로>.controller.<이름>_controller import router as <이름>_router`를 추가하고 `app.include_router(<이름>_router)`로 등록한다.
  - 상태를 바꾸는 POST가 있으면 `app.include_router(<이름>_router, dependencies=[Depends(require_frontend)])`로 건다. `require_frontend`를 정의한 줄보다 뒤에서 등록해야 한다(`feature_router` 참고).
  - 사용자 데이터를 다루면 `Depends(current_user)`를 건다.
  - 등록하면 `docs/api-endpoints.md`의 엔드포인트 표에 줄을 추가한다.
- **`data/` 폴더**
  - 데이터를 커밋할지 사용자와 정한다. `.gitignore`에 든 폴더(예: `backend/spokes/launcher/feature/data/`)는 운영 서버에 없다.
- **머신러닝 코드**
  - `.claude/rules/machine-learning.md`를 따른다. 학습 코드를 운영 import 경로(`main.py`가 불러오는 파일)에 넣지 않는다.
- **커밋**
  - 사용자가 요청할 때만 한다.

### 6. 보고

끝나면 한글로 짧게 보고한다.

- 만든 파일 트리. 이미 있어서 건너뛴 파일은 따로 적는다.
- 확인 결과: 모듈 import, `import main`
- 하지 않은 것: 엔드포인트, `main.py` 등록, 데이터 폴더. 다음에 할 일로 안내한다.
