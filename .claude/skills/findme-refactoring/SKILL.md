---
name: findme-refactoring
description: "이미 있는 MVC 모듈을 헥사고날 + 클린 아키텍처 + DDD 구조로 바꾸기"
argument-hint: "<이름 또는 경로> 예: saju, feature, backend/spokes/launcher/inbox"
disable-model-invocation: true
---

## 기본 흐름

`/findme-refactoring saju`처럼 입력하면, 그 폴더의 MVC 코드(controller·model·service)를 타이타닉·서울과 같은 클린 구조로 옮긴다.

**자리만 바꾸고 동작은 그대로 둔다.** 주소, 요청·응답 키, 상태 코드, 안내 문구, 계산 결과가 바꾸기 전과 같아야 한다.

| 하고 싶은 일 | 스킬 |
|---|---|
| 이미 있는 MVC 모듈을 클린 구조로 바꾸기 | `/findme-refactoring <이름 또는 경로>` (이 스킬) |
| 새 모듈을 클린 구조로 만들기 | `/findme-clean <경로>` |

목표 구조, 의존 규칙, import 방법, 파일 이름은 `.claude/skills/findme-clean/SKILL.md`와 같다. **시작하기 전에 그 파일을 읽는다.**

## 필수규칙 (MUST)

### 1. 대상 확인

1. 인자가 없으면 아무것도 바꾸지 말고 어느 모듈인지 묻는다. 한 번에 모듈 하나만 바꾼다.
2. 폴더가 없으면 멈추고 `/findme-clean`을 안내한다.
3. 이미 `adapter`·`domain`·`use_cases`가 있고 MVC 폴더가 없으면 "이미 클린 구조"라고 보고한다. 빠진 폴더나 `__init__.py`만 `/findme-clean`과 같은 방법으로 채운다.
4. 입력한 이름이 여러 곳에 있으면 스크립트가 멈춘다. 어느 것인지 묻는다.

### 2. 바꾸기 전에 기록하기

1. 모듈의 모든 파일을 크기와 함께 확인하고, 내용이 있는 파일은 끝까지 읽는다. `.env`의 값은 출력하지 않는다.
2. 이 모듈을 쓰는 곳을 저장소 전체에서 찾는다: `main.py`, 다른 모듈의 import, 테스트의 import와 monkeypatch 경로, `.gitignore`, `docs/`, `.claude/`, 프론트의 위치 주석.
3. 모듈 폴더를 스크래치패드에 복사해 둔다(`.env` 제외). 커밋하지 않은 작업이 있을 수 있어 git만 믿지 않는다.
4. 기준값을 남긴다: 테스트 결과, 서버의 `app.openapi()`를 JSON으로 저장한 것, 주요 조회 API의 응답, 자료 파일의 해시. 이미 실패하는 테스트가 있으면 먼저 알린다.

### 3. 틀 만들기

저장소 루트에서 실행한다. 옛 파일은 건드리지 않고, 폴더와 `__init__.py`, 서로 연결된 기본 파일 9개를 만든다.

```powershell
$py = "$(conda info --base)\envs\venv\python.exe"
& $py .claude\skills\findme-clean\scripts\scaffold.py --target <이름 또는 경로> --refactor --dry-run
& $py .claude\skills\findme-clean\scripts\scaffold.py --target <이름 또는 경로> --refactor
# 옮길 코드가 있을 때만 선택 폴더를 더한다
& $py .claude\skills\findme-clean\scripts\scaffold.py --target <이름 또는 경로> --refactor --with gateway
```

"옛 이름의 폴더가 있어" 오류가 나면(`repository`, `value_objects`, `app`, `ports/input` 등) 오류에 나온 새 이름으로 폴더를 먼저 바꾸고 import를 고친 뒤 다시 실행한다.

### 4. 코드 옮기기

안쪽(`domain`)부터 옮긴다. 기본 파일 9개는 옮긴 코드로 채운다.

| 옛 자리 | 하는 일 | 새 자리 |
|---|---|---|
| `controller/` | 주소, 입력 검증, 오류를 상태 코드로 바꾸기 | `adapter/inbound/api/v1/router/<이름>_router.py` |
| `model/` | Pydantic 요청·응답 (라우터만 씀) | `adapter/inbound/api/v1/schema/<이름>_schema.py` |
| `model/` | Pydantic 요청·응답 (서비스도 씀) | `use_cases/dtos/<이름>_dto.py`, 라우터가 여기서 가져다 쓴다 |
| `model/` | 업무 데이터와 규칙 | `domain/entities`, `domain/vos` |
| `service/` | 일의 순서 | `use_cases/interactors/<이름>_interactor.py` |
| `service/` | 계산과 규칙 | `domain/services`, `domain/strategies` |
| `service/` | 파일·DB 읽고 쓰기 | `adapter/outbound/repositories` + `repository_port.py` |
| `service/` | 외부 API 호출 | `adapter/outbound/gateway` + `output_port.py` |
| 터미널에서 실행하는 부분 | 명령 | `adapter/inbound/cli` |
| `data/`, `test_*.py`, `main.py`, `requirements.txt` | | 옮기지 않는다 (import만 고친다) |

- 포트에는 실제로 부르는 메서드만 `@abstractmethod`로 적는다. 옮길 내용이 없는 파일은 기본 틀로 둔다.
- 저장소나 게이트웨이가 내고 라우터가 상태 코드로 바꾸는 예외는 포트 파일에 둔다. 양쪽 모두 포트를 import할 수 있다. 예: 타이타닉 `ModelNotReadyError`
- 클래스 이름은 바꾸지 않는다. 기본 파일의 빈 클래스(`<Pascal>Dto` 등)는 옮긴 클래스로 바꿔 넣는다. 서비스 클래스만 `<Pascal>Interactor`가 된다.
- 라우터 객체가 여러 개면(`read_router`, `public_router`) 이름과 순서까지 그대로 옮긴다.
- 서버와 연결되지 않은 단독 스크립트는 나누지 말고 파일째 옮긴다. 예: 사주 `data_download_service.py` → `adapter/outbound/gateway/`
- 코드를 고쳐 쓰거나 기능을 더하지 않는다. 고칠 점을 찾으면 보고만 한다.
- `Path(__file__)`로 찾는 경로는 폴더 깊이가 달라지므로 `parents[n]`을 다시 센다.
- 함수 안에 있던 import(pandas 등)는 함수 안에 그대로 둔다.
- 예외 종류와 안내 문구를 그대로 옮긴다. 로그에만 남기던 내용을 응답으로 내보내지 않는다.

### 5. 연결하고 옛 폴더 지우기

1. 2절에서 찾은 곳의 import와 경로를 새 자리로 고친다. `main.py`의 등록 순서와 `Depends(...)`(`require_frontend`, `require_admin`, `current_user`)는 그대로 유지한다.
2. 옛 파일은 아래 둘 중 하나일 때만 지운다.
   - 내용이 모두 새 자리로 옮겨졌다.
   - 0바이트이거나, 빈 클래스 골격(`pass`만 있는 `__init__`)뿐이다.
3. `controller`·`model`·`service` 폴더는 `rmdir`로 지운다. 비어 있지 않으면 실패하므로, 남은 파일을 확인한다. `rm -rf`로 지우지 않는다.
4. 어디로 옮길지 확실하지 않은 파일은 지우지 말고 사용자에게 묻는다.

### 6. 확인

2절의 기준값과 비교한다. 하나라도 다르면 고치고 다시 확인한다.

1. 모듈의 모든 `.py`가 import된다.
2. `import main`이 성공하고, pandas·numpy·scipy·sklearn을 새로 불러오지 않는다. 사주는 `saju` 폴더에서 확인한다.
3. 테스트가 전과 같은 개수로 통과한다. 이 모듈을 쓰는 다른 모듈의 테스트도 돌린다.
4. `app.openapi()`와 조회 API의 응답이 전과 같다. 스키마 클래스 이름은 바꾸지 않아야 OpenAPI가 같다.
5. 자료 파일의 해시가 전과 같다.
6. 의존 규칙을 지킨다(출력이 없어야 한다).

   ```bash
   grep -rnE "^\s*(from|import) .*(adapter|use_cases|fastapi)" <모듈>/domain --include=*.py
   grep -rnE "^\s*(from|import) .*(adapter|fastapi)" <모듈>/use_cases --include=*.py
   ```

7. 옛 경로가 남지 않았다: 저장소에서 `<모듈>.controller`, `<모듈>.service`, `<모듈>.model`, `<모듈>/service` 등을 찾아 본다.

실제 Supabase·메일·외부 API는 부르지 않는다. 확인하지 못한 것은 "확인 못 함"이라고 적는다.

### 7. 보고

한글로 짧게 보고한다: 옛 자리 → 새 자리 표, 지운 파일, 고친 다른 파일, 확인 결과, 확인하지 못한 것. 백업 위치도 알린다. 커밋은 사용자가 요청할 때만 한다.
