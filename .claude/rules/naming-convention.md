# 명명 규칙 (Naming Convention)

`*_controller.py`를 제외한 나머지 파일은 스네이크 표기 파일명을 파스칼 표기로 바꿔 클래스명을 주고, 기본으로 `__init__`을 `pass`로 만든다. 추가 코딩은 사용자가 승인할 때만 진행한다. 이 작업은 파일을 만들고 엔터를 누르면 파일 생성과 동시에 일어난다.

예: `allocation_service.py`

```python
class AllocationService:

    def __init__(self):
        pass
```

## 확정된 결정 (다시 묻지 않고 그대로 적용)

아래 항목은 2026-12-18 사용자가 설치를 승인한 결정이다. 같은 상황에서 다시 질문하지 않고 바로 적용한다.
여기에 없는 질문은 이 규칙으로 자동 승인하지 않는다. 그런 질문은 `AGENTS.md`의 "확실하지 않으면 묻는다"를 따른다.

1. **트리거**: Claude Code PostToolUse 훅과 IDE 감시 스크립트를 모두 쓴다.
   - 훅: `.claude/settings.json`의 `Write` → `.claude/hooks/naming_convention.py`
   - IDE 감시: 저장소 루트에서 `python .claude\hooks\naming_convention.py --watch` (켜 둔 동안만 동작, `Ctrl+C`로 끈다)
2. **적용 범위**: `backend/` 아래 `.py` 파일 중 내용이 빈 새 파일에만 적용한다. 내용이 있는 파일은 건드리지 않는다. `saju/`는 범위 밖이다.
3. **제외 대상**: `*_controller.py`(언더스코어), `__init__.py`, `venv`·`.venv`·`__pycache__`·`node_modules`·`.git` 폴더.
4. **기존 빈 파일**: IDE 감시(`--watch`)를 켤 때 이미 있던 빈 `.py` 파일에도 클래스 골격을 넣는다. BOM만 있는 파일도 빈 파일로 본다. Claude Code 훅은 지금처럼 방금 쓴 파일만 처리한다.
   - 2026-12-18에는 채우지 않기로 했다가, 2026-12-21 사용자 결정으로 교수님 커밋 `b87b880`과 같게 바꿨다.
   - 골격은 자리 표시일 뿐이다. 강의 진도에 맞춰 채울 때 필요 없으면 지우고 쓴다. 예: `backend/spokes/workspace/titanic/submit_titanic.py`(12/21 오타 `submic`에서 이름만 바꿈)는 교수님 파일처럼 `main()` 함수 스크립트가 될 자리라, 채울 때 골격 클래스 `SubmitTitanic`을 지운다.
5. **패키지 `__init__.py`**: 새 폴더에 `.py` 파일을 만들었는데 `__init__.py`가 없으면 빈 `__init__.py`를 추가한다. 2026-12-21부터 훅이 골격을 넣을 때 그 파일의 폴더에 만든다. 단, `backend/` 폴더 자체에는 만들지 않는다. 만들면 pytest가 같은 모듈을 두 번 불러온다(교수님 훅과 다른 점).
6. **파일명 접미사**: controller·service·model 폴더의 파일은 짧은 이름을 받아도 `_controller`·`_service`·`_model`을 붙인다. 클래스명은 접미사까지 포함한다(`model/allocation_request_model.py` → `AllocationRequestModel`).
   - 단, 교수님 저장소에 같은 역할의 파일이 이미 있으면 교수님 파일 이름을 그대로 쓴다(2026-12-18 "교수님과 최대한 동일하게"). 예: `model/allocation_request.py` → `AllocationRequest`
