---
name: findme-clean
description: "입력한 백엔드 경로에 헥사고날 + 클린 아키텍처 + DDD 구조(폴더·파일) 만들기"
argument-hint: "<경로> [선택 폴더] 예: backend/spokes/abc, backend/spokes/abc builders gateway, saju"
disable-model-invocation: true
---

## 기본 흐름

1. 사용자가 `/findme-clean backend/spokes/abc`처럼 경로를 입력한다.
2. Claude가 스크립트를 실행해 그 경로에 타이타닉·서울과 같은 폴더와 파일을 만든다. 폴더가 없으면 새로 만들고, 사용자가 미리 만들어 둔 폴더면 그 안을 채운다.
3. 확인한 뒤 보고한다.

**모든 폴더에 `__init__.py`를 반드시 만든다.** 중간 폴더와 사용자가 따로 만든 하위 폴더도 포함한다. 예외는 둘뿐이다: 서버 폴더인 `backend/`·`saju/` 자체(만들면 pytest가 같은 모듈을 두 번 불러온다)와 `data` 폴더(코드가 아니라 자료를 둔다).

| 하고 싶은 일 | 스킬 |
|---|---|
| 새 모듈을 클린 구조로 만들기 | `/findme-clean <경로>` (이 스킬) |
| 이미 있는 MVC 모듈을 클린 구조로 바꾸기 | `/findme-refactoring <이름 또는 경로>` |
| 새 모듈을 MVC 구조로 만들기 | `/findme-mvc <경로>` |

**구조만 만든다.** 엔드포인트, `main.py` 등록, 데이터 폴더, 프론트 화면은 만들지 않는다.

## 세 가지를 합친 방법

| 출처 | 가져온 것 | 폴더 |
|---|---|---|
| 헥사고날 | 바깥과는 포트(약속)와 어댑터(구현)로만 만난다 | `adapter/inbound`, `adapter/outbound`, `use_cases/ports` |
| 클린 아키텍처 | 의존은 바깥에서 안쪽으로만 향한다 | `adapter` → `use_cases` → `domain` |
| DDD | 업무 규칙은 도메인 객체가 갖는다 | `domain/entities`, `domain/vos`, `domain/services` |

```
<모듈>/
├── adapter/
│   ├── inbound/                     # 바깥 → 안: 요청을 받는 쪽
│   │   ├── agent/
│   │   └── api/v1/{router, schema, presenter, view_model}/
│   └── outbound/                    # 안 → 바깥: 부탁받은 일을 하는 쪽
│       └── {repositories, mappers, orm}/
├── use_cases/
│   ├── ports/                       # input_port · output_port · repository_port (.py 3개)
│   ├── interactors/                 # 입력 포트 구현, 일의 순서
│   └── dtos/
├── domain/                          # 가장 안쪽: 규칙과 계산
│   └── {entities, vos, strategies, constants}/
└── tests/
```

### 의존 규칙

| 폴더 | import해도 되는 것 | 안 되는 것 |
|---|---|---|
| `domain` | `domain` | `use_cases`, `adapter`, FastAPI, 파일·DB·네트워크 |
| `use_cases` | `domain`, `use_cases` | `adapter`, FastAPI |
| `adapter` | `use_cases`, `domain` | |

- 저장소는 라우터가 만들어 인터랙터에 끼운다. 인터랙터는 포트만 안다.
- 모듈 안에서는 상대 경로로 import한다. 폴더를 옮겨도 깨지지 않는다.
- 사주 서버(`saju/`)만 다르다. 폴더 전체가 모듈 하나이고 그 폴더에서 서버를 켜므로, `from use_cases.ports.input_port import InputPort`처럼 `saju/`를 기준으로 import한다.
- 모듈 밖에서 부를 때는 `spokes....`로 시작한다. `backend.`을 붙이지 않는다(서버가 켜지지 않는다).
- pandas·numpy·scipy·sklearn은 함수 안에서 불러온다. `import main` 때 불러오면 운영 서버가 무거워진다. 타입 표시에만 필요하면 `TYPE_CHECKING` 아래에 둔다.

### 선택 폴더

실제로 넣을 코드가 있을 때만 더한다.

| 이름 | 폴더 | 언제 |
|---|---|---|
| `builders` | `domain/builders` | 조건이 많은 객체를 단계별로 만들 때 (서울 배분 조건) |
| `handlers` | `domain/handlers` | 검사를 차례로 이어 할 때 (서울 배분 검증) |
| `services` | `domain/services` | 한 엔티티에 넣기 애매한 계산 (서울 배분 효과) |
| `gateway` | `adapter/outbound/gateway` | 외부 API를 부를 때 (서울 구글 위치 조회) |
| `cli` | `adapter/inbound/cli` | 터미널 명령 (서울 경찰서 위치) |
| `grpc`, `websocket` | `adapter/inbound/...` | 그 방식으로 요청을 받을 때 |

## 필수규칙 (MUST)

### 1. 인자 해석

1. 인자가 없으면 아무것도 만들지 말고 어느 경로인지 묻는다.
2. 경로가 있으면(`spokes/guest/weather`, `backend/...`, `C:\dev\FindMe\backend\...`) 그대로 쓴다. 없는 경로면 스크립트가 폴더부터 만든다.
3. 이름만 있으면 스크립트가 `backend/` 안에서 이미 있는 폴더를 찾는다. 같은 이름이 여러 개면 멈추므로, 어느 것인지 사용자에게 묻는다.
4. 이름만 받았는데 폴더를 찾지 못하면 위치를 짐작하지 말고, `backend/spokes/<이름>`처럼 경로로 알려 달라고 한다.
5. `saju`(`@saju`)는 저장소 루트의 사주 서버다. `saju/` 안쪽 경로는 받지 않는다. `saju/`는 Supabase를 직접 부르지 않는다.
6. 이름은 영어 소문자 snake_case만 된다. 아니면 snake_case 이름을 제안해 묻는다.
7. 구조 말고 다른 요청(엔드포인트 등)이 함께 있으면 구조를 먼저 만들고, 그 요청은 `AGENTS.md`를 따른다.

### 2. 만들기

저장소 루트에서 실행한다. 이미 코드가 있는 모듈이면 `--dry-run`을 붙여 만들 목록을 먼저 본다.

```powershell
$py = "$(conda info --base)\envs\venv\python.exe"
& $py .claude\skills\findme-clean\scripts\scaffold.py --target <이름 또는 경로>
# 선택 폴더 더하기
& $py .claude\skills\findme-clean\scripts\scaffold.py --target <이름 또는 경로> --with builders gateway
```

- **없는 경로나 빈 폴더**(`.py` 파일이 없거나 `__init__.py`만 있음): 하위 폴더, `__init__.py`, 서로 연결된 기본 파일 9개(entity, dto, 포트 3개, interactor, repository, schema, router)를 만든다.
- **기본 파일의 클래스**: 파일 이름을 파스칼 표기로 바꾼 클래스와 `__init__` 생성자가 들어 있다. 예: `abc_dto.py` → `class AbcDto:`, `input_port.py` → `class InputPort(ABC):`. 인터랙터의 생성자만 `pass`가 아니라 저장소를 받는다. 라우터는 FastAPI의 `router` 객체를 두는 파일이라 클래스가 없다.
- **이미 코드가 있는 모듈**: 없는 폴더와, 빠진 `__init__.py`만 만든다.
- 있는 파일은 고치지 않는다. 손으로 옮기거나 지워서 맞추지 않는다.
- "MVC 구조의 모듈" 오류가 나면 멈추고 `/findme-refactoring`을 안내한다.
- "옛 이름의 폴더가 있어" 오류가 나면 멈추고, 이름을 바꿀지 사용자에게 묻는다. `syntax`가 여기에 해당한다(2026-12-22 사용자가 그대로 두라고 함).

### 3. 확인

새로 만들었으면 `backend` 폴더에서 실행한다. `<import 경로>`는 `spokes.workspace.weather`처럼 점으로 잇는다.

```powershell
Set-Location backend
& $py -c "from <import 경로>.adapter.inbound.api.v1.router.<이름>_router import router, service; print('OK', router.prefix)"
& $py -c "import main; print('import main OK')"
```

사주 서버면 `saju` 폴더에서 실행하고, `<import 경로>.`은 뺀다(`from adapter.inbound...`).

이미 있는 모듈이면 `import main`과 그 모듈의 테스트를 돌린다. 하나라도 실패하면 원인을 고치고 다시 확인한다.

### 4. 코드를 채울 때

사용자가 요청할 때만 한다. 안쪽부터 채운다.

1. `domain`: 엔티티와 값 객체, 규칙
2. `use_cases/ports`: 필요한 약속을 `@abstractmethod`로
3. `use_cases/interactors`: 일의 순서
4. `adapter/outbound`: 파일·DB·외부 API
5. `adapter/inbound`: 스키마와 라우터, 그다음 `main.py` 등록과 `docs/api-endpoints.md` 표

- 파일 이름: `_entity`, `_vo`, `_strategy`, `_dto`, `_interactor`, `_repository`, `_gateway`, `_schema`, `_router`, `_presenter`. 클래스 이름은 파일 이름을 파스칼 표기로 바꾼 것이다. 새 파일을 더할 때도 클래스와 `__init__`을 기본으로 둔다. 포트 3개는 파일 이름이 고정이라 클래스도 `InputPort`, `OutputPort`, `RepositoryPort`다.
- 스키마를 채울 때는 기본 `__init__`을 지우고 Pydantic `BaseModel`을 상속한다. 그대로 두면 값이 채워지지 않는다.
- 값 객체는 `@dataclass(frozen=True)`로 만들어 값이 바뀌지 않게 한다.
- 쓰지 않는 폴더는 비워 둔다. 채우려고 억지로 코드를 만들지 않는다.
- Supabase는 `backend/supabase_db.py`의 `db_request()`로만 부르고, 그 호출은 `adapter/outbound/repositories`에 둔다.
- 머신러닝 코드는 `.claude/rules/machine-learning.md`를 따른다.

### 5. 보고

한글로 짧게 보고한다: 만든 것, 이미 있어 그대로 둔 것, 확인 결과, 하지 않은 것(엔드포인트, `main.py` 등록, 데이터 폴더). 커밋은 사용자가 요청할 때만 한다.
