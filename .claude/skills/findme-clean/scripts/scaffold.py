"""입력한 backend/ 아래 경로(또는 사주 서버 saju/)에 헥사고날 + 클린 아키텍처 + DDD 틀을 만든다 (기준: titanic·seoul).

- 폴더가 없으면 만들고, 이미 만들어 둔 폴더면 그 안을 채운다
- 모든 폴더에 __init__.py를 넣는다 (서버 폴더인 backend/·saju/ 자체와 data 폴더는 제외)
- 새 모듈: 하위 폴더, 빈 __init__.py, 서로 연결된 기본 파일 9개
- 이미 코드가 있는 모듈: 없는 폴더와 __init__.py만
- --refactor: MVC 모듈 안에 틀을 만든다. 옛 코드를 옮기는 일은 /findme-refactoring 절차가 맡는다
- 있는 파일은 절대 고치지 않는다. 문제가 있으면 아무것도 만들기 전에 멈춘다
"""

from __future__ import annotations

import argparse
import ast
import keyword
import re
import sys
from datetime import date
from pathlib import Path

# 타이타닉과 서울에 모두 있는 공통 폴더
LAYOUT: tuple[str, ...] = (
    "adapter/inbound/agent",
    "adapter/inbound/api/v1/presenter",
    "adapter/inbound/api/v1/router",
    "adapter/inbound/api/v1/schema",
    "adapter/inbound/api/v1/view_model",
    "adapter/outbound/mappers",
    "adapter/outbound/orm",
    "adapter/outbound/repositories",
    "domain/constants",
    "domain/entities",
    "domain/strategies",
    "domain/vos",
    "use_cases/dtos",
    "use_cases/interactors",
    "use_cases/ports",
    "tests",
)

# 필요할 때만 --with로 더하는 폴더
EXTRAS: dict[str, str] = {
    "builders": "domain/builders",
    "handlers": "domain/handlers",
    "services": "domain/services",
    "cli": "adapter/inbound/cli",
    "grpc": "adapter/inbound/grpc",
    "websocket": "adapter/inbound/websocket",
    "gateway": "adapter/outbound/gateway",
}

# 옛 이름이 남은 모듈에 만들면 같은 역할의 폴더가 두 벌이 되므로 멈춘다
OLD_NAMES: dict[str, str] = {
    "app": "use_cases",
    "use_case": "use_cases",
    "use_cases/use_cases": "use_cases/interactors",
    "use_cases/ports/input": "use_cases/ports/input_port.py",
    "use_cases/ports/output": "use_cases/ports/output_port.py, repository_port.py",
    "adapter/outbound/mapper": "adapter/outbound/mappers",
    "adapter/outbound/repository": "adapter/outbound/repositories",
    "domain/value_objects": "domain/vos",
}

# 폴더 전체가 모듈 하나인 서버. 서버를 이 폴더에서 켜므로(main.py) 상대 경로로는 폴더 밖까지 올라갈 수 없다
SERVER_MODULE = "saju"
# 모듈이 아니라 모듈을 담는 폴더
CONTAINERS = {"hub", "infra", "shared", "spokes", "spokes/guest", "spokes/launcher", "spokes/workspace"}
# 이미 있는 모듈의 안쪽 폴더 이름. 여기에 틀을 또 만들지 않는다
LAYER_DIRS = {"adapter", "domain", "use_cases", "controller", "model", "service"}
# 클린 구조의 가장 바깥 폴더. 하나라도 있으면 이미 클린 구조로 본다
CLEAN_DIRS = ("adapter", "domain", "use_cases")
# 이 폴더가 바로 아래에 있으면 MVC 모듈이다. 두 구조를 섞지 않는다
MVC_DIRS = ("controller", "model", "service")
SKIPPED_DIRS = {".git", ".venv", "venv", "__pycache__", "node_modules", "data"}

# 기본 파일. __NAME__ = 모듈 이름(snake_case), __PASCAL__ = 클래스 이름, __DATE__ = 오늘(MM/DD)
# 클래스 이름 = 파일 이름을 파스칼 표기로 바꾼 것(abc_dto.py -> AbcDto, input_port.py -> InputPort), 기본으로 __init__ 생성자를 둔다
# 라우터만 클래스가 없다: FastAPI의 router 객체를 만드는 파일이다
# import는 상대 경로로 쓴다: 모듈 폴더를 통째로 옮겨도 깨지지 않는다 (SERVER_MODULE만 absolute_imports로 바꾼다)
TEMPLATES: dict[str, str] = {
    "domain/entities/__NAME___entity.py": '''\
# [추가 __DATE__] __NAME__ 엔티티 = 식별자가 있는 도메인 객체와 그 규칙. 파일·DB·API를 모른다. 아직 비어 있는 자리
class __PASCAL__Entity:

    def __init__(self):
        pass
''',
    "use_cases/dtos/__NAME___dto.py": '''\
# [추가 __DATE__] __NAME__ DTO = 유스케이스에 들어오고 나가는 데이터 모양. 아직 비어 있는 자리
class __PASCAL__Dto:

    def __init__(self):
        pass
''',
    "use_cases/ports/input_port.py": '''\
# [추가 __DATE__] __NAME__ 입력 포트 = 바깥(라우터·에이전트)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors에 있다. 메서드는 @abstractmethod로 추가한다
from abc import ABC


class InputPort(ABC):

    def __init__(self):
        pass
''',
    "use_cases/ports/output_port.py": '''\
# [추가 __DATE__] __NAME__ 출력 포트 = 결과를 보여 줄 모양으로 바꾸거나(presenter) 외부 서비스에 부탁할 때(gateway) 쓰는 약속
# 데이터를 읽고 쓰는 약속은 repository_port.py에 따로 둔다
from abc import ABC


class OutputPort(ABC):

    def __init__(self):
        pass
''',
    "use_cases/ports/repository_port.py": '''\
# [추가 __DATE__] __NAME__ 저장소 포트 = 유스케이스가 데이터를 읽고 써 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어디서(파일·DB) 어떻게 읽는지는 모른다. 구현은 adapter/outbound/repositories에 있다
from abc import ABC


class RepositoryPort(ABC):

    def __init__(self):
        pass
''',
    "use_cases/interactors/__NAME___interactor.py": '''\
# [추가 __DATE__] __NAME__ 인터랙터 = 입력 포트의 약속을 실제로 하는 곳. 일의 순서만 정하고 규칙은 domain에 맡긴다
# 저장소는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
from ..ports.input_port import InputPort
from ..ports.repository_port import RepositoryPort


class __PASCAL__Interactor(InputPort):

    def __init__(self, repository: RepositoryPort):
        self.repository = repository
''',
    "adapter/outbound/repositories/__NAME___repository.py": '''\
# [추가 __DATE__] __NAME__ 저장소(출력 어댑터) = 저장소 포트의 약속을 파일·DB로 지키는 곳. 위치와 읽는 방법은 여기서만 안다
from ....use_cases.ports.repository_port import RepositoryPort


class __PASCAL__Repository(RepositoryPort):

    def __init__(self):
        pass
''',
    "adapter/inbound/api/v1/schema/__NAME___schema.py": '''\
# [추가 __DATE__] __NAME__ API 요청·응답 모양 (키는 영어 snake_case). 아직 비어 있는 자리
# 채울 때는 __init__을 지우고 Pydantic BaseModel을 상속한다 (BaseModel이 생성자를 대신 만들어 준다)
class __PASCAL__Schema:

    def __init__(self):
        pass
''',
    "adapter/inbound/api/v1/router/__NAME___router.py": '''\
# [추가 __DATE__] __NAME__ 라우터(입력 어댑터) = 요청 받기·입력 검증·유스케이스 호출·응답 반환만 한다
# 아직 엔드포인트가 없고 main.py에도 등록하지 않았다
from fastapi import APIRouter

from ......use_cases.interactors.__NAME___interactor import __PASCAL__Interactor
from ......use_cases.ports.input_port import InputPort
from .....outbound.repositories.__NAME___repository import __PASCAL__Repository

router = APIRouter(prefix="/__NAME__")
# 라우터(바깥)가 인터랙터에 저장소(출력 어댑터)를 끼워 조립한다
service: InputPort = __PASCAL__Interactor(__PASCAL__Repository())
''',
}


def is_link(path: Path) -> bool:
    """심볼릭 링크와 Windows 정션은 거부한다: 프로젝트 밖에 쓰지 않게."""
    is_junction = getattr(path, "is_junction", None)
    return path.is_symlink() or bool(is_junction and is_junction())


def project_root() -> Path:
    """이 스크립트에서 위로 올라가며 .git이 있는 폴더를 찾는다."""
    for candidate in Path(__file__).resolve().parents:
        if (candidate / ".git").exists():
            return candidate
    raise ValueError("프로젝트 루트(.git)를 찾지 못했습니다. --root로 알려 주세요.")


def check_name(part: str) -> None:
    if not re.fullmatch(r"[a-z][a-z0-9_]*", part) or keyword.iskeyword(part):
        raise ValueError(f"폴더 이름은 영어 소문자로 시작하는 snake_case여야 하고 예약어는 쓸 수 없습니다: {part}")


def resolve_target(root: Path, target: str) -> Path:
    """backend 기준 경로, 저장소 기준 경로, 절대 경로, backend 안에서 하나뿐인 폴더 이름, 또는 saju를 받는다.

    경로는 없어도 된다(새로 만든다). 이름만 받으면 어디에 만들지 알 수 없으므로 이미 있는 폴더여야 한다.
    """
    backend = (root / "backend").resolve(strict=True)
    given = Path(target.lstrip("@").replace("\\", "/"))  # @ = Claude Code에서 파일을 가리킬 때 붙는 표시
    server = root / SERVER_MODULE
    if (root / given).resolve().is_relative_to(server):
        if (root / given).resolve() != server or is_link(server) or not server.is_dir():
            raise ValueError(f"사주 서버는 폴더 전체가 모듈 하나입니다. {SERVER_MODULE}로 입력해 주세요: {target}")
        return server
    if given.is_absolute():
        path = given
    elif given.parts[:1] == ("backend",):
        path = root / given
    else:
        path = backend / given

    if not path.is_dir() and len(given.parts) == 1:
        found = [
            item for item in backend.rglob(target)
            if item.is_dir() and not SKIPPED_DIRS.intersection(item.relative_to(backend).parts)
        ]
        if len(found) > 1:
            listed = ", ".join(item.relative_to(backend).as_posix() for item in found)
            raise ValueError(f"같은 이름의 폴더가 여러 개입니다({listed}). 경로로 알려 주세요.")
        if not found:
            raise ValueError(f"폴더를 찾지 못했습니다: {target} (새로 만들려면 경로로 입력해 주세요. 예: backend/spokes/{target})")
        path = found[0]

    if is_link(path):
        raise ValueError(f"링크 폴더에는 만들지 않습니다: {target}")
    resolved = path.resolve()
    if resolved == backend or not resolved.is_relative_to(backend):
        raise ValueError(f"backend/ 아래의 모듈 폴더여야 합니다: {target}")
    relative = resolved.relative_to(backend)
    for part in relative.parts:
        check_name(part)
    if relative.as_posix() in CONTAINERS:
        raise ValueError(f"모듈을 담는 폴더입니다. 그 안의 모듈 이름까지 적어 주세요: {relative.as_posix()}/<이름>")
    if LAYER_DIRS.intersection(relative.parts):
        raise ValueError(f"모듈의 안쪽 폴더입니다. 모듈 폴더를 알려 주세요: {relative.as_posix()}")
    return resolved


def has_code(target: Path) -> bool:
    """__init__.py와 서버를 켜는 main.py 말고 다른 .py 파일이 있으면 이미 코드가 있는 모듈로 본다."""
    return any(
        path.name != "__init__.py" and path != target / "main.py" and not SKIPPED_DIRS.intersection(path.relative_to(target).parts)
        for path in target.rglob("*.py")
    )


def needs_base_files(target: Path, refactor: bool) -> bool:
    """기본 파일 9개를 만들지 정한다. MVC에서 바꿀 때는 옛 코드가 있어도, 클린 구조가 아직 없으면 만든다."""
    if refactor:
        return not any((target / name).is_dir() for name in CLEAN_DIRS)
    return not has_code(target)


def absolute_imports(relative: str, source: str) -> str:
    """상대 경로 import를 서버 폴더 기준으로 바꾼다. 예: from ......use_cases.x -> from use_cases.x"""
    package = Path(relative).parent.parts

    def convert(match: re.Match[str]) -> str:
        base = package[: len(package) - (len(match[1]) - 1)]
        return "from " + ".".join((*base, match[2]))

    return re.sub(r"^from (\.+)(\w\S*)", convert, source, flags=re.MULTILINE)


def build_plan(server: Path, target: Path, extras: list[str], refactor: bool) -> tuple[list[Path], dict[Path, str]]:
    """만들 폴더(상위 먼저)와 파일 내용을 정한다. 아직 아무것도 쓰지 않는다."""
    # 서버 폴더(backend·saju) 바로 아래부터 모듈 폴더까지. 서버 폴더 자체에는 __init__.py를 만들지 않는다(pytest가 같은 모듈을 두 번 불러온다)
    directories: list[Path] = [
        path for path in (*reversed(target.parents), target) if path.is_relative_to(server) and path != server
    ]
    for relative in (*LAYOUT, *(EXTRAS[name] for name in extras)):
        current = target
        for part in Path(relative).parts:
            current = current / part
            if current not in directories:
                directories.append(current)
    # 틀에 없는, 사용자가 따로 만든 하위 폴더에도 __init__.py를 넣는다 (MVC에서 바꿀 때 곧 없앨 옛 폴더는 빼고)
    skipped = SKIPPED_DIRS.union(MVC_DIRS if refactor else ())
    directories.extend(
        path for path in sorted(target.rglob("*"))
        if path.is_dir() and path not in directories and not skipped.intersection(path.relative_to(target).parts)
    )
    plan = {directory / "__init__.py": "" for directory in directories}
    if needs_base_files(target, refactor):
        name = target.name
        pascal = "".join(part[:1].upper() + part[1:] for part in name.split("_") if part)
        for relative, source in TEMPLATES.items():
            text = source.replace("__DATE__", date.today().strftime("%m/%d"))
            text = text.replace("__NAME__", name).replace("__PASCAL__", pascal)
            if target == server:
                text = absolute_imports(relative, text)
            plan[target / relative.replace("__NAME__", name)] = text
    return directories, plan


def validate(target: Path, directories: list[Path], plan: dict[Path, str], refactor: bool) -> None:
    """파일 시스템을 건드리기 전에 전부 확인한다."""
    mvc = [name for name in MVC_DIRS if (target / name).is_dir()]
    if mvc and not refactor:
        raise ValueError(f"MVC 구조의 모듈입니다({', '.join(mvc)}). 클린 구조로 바꾸려면 /findme-refactoring을 써 주세요")
    if refactor and not target.is_dir():
        raise ValueError("바꿀 폴더가 없습니다. 새 모듈을 만들려면 /findme-clean을 써 주세요")
    old = [f"{name} -> {new}" for name, new in OLD_NAMES.items() if (target / name).is_dir()]
    if old:
        raise ValueError("옛 이름의 폴더가 있어 두 벌이 됩니다. 먼저 이름을 맞춰 주세요: " + "; ".join(old))
    for directory in directories:
        if is_link(directory) or (directory.exists() and not directory.is_dir()):
            raise ValueError(f"폴더를 만들 자리에 다른 것이 있습니다: {directory}")
    for path, source in plan.items():
        if is_link(path) or (path.exists() and not path.is_file()):
            raise ValueError(f"파일을 만들 자리에 다른 것이 있습니다: {path}")
        ast.parse(source, filename=str(path))


def scaffold(directories: list[Path], plan: dict[Path, str]) -> tuple[list[Path], list[Path]]:
    created: list[Path] = []
    preserved: list[Path] = []
    for directory in directories:
        directory.mkdir(exist_ok=True)
    for path, source in plan.items():
        try:
            # "x" = 새 파일만 만든다. 이미 있으면 덮어쓰지 않고 예외가 난다
            with path.open("x", encoding="utf-8", newline="\n") as handle:
                handle.write(source)
            created.append(path)
        except FileExistsError:
            preserved.append(path)
    return created, preserved


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--target", required=True, help="모듈 경로(예: backend/spokes/abc, 없으면 만든다), 이미 있는 폴더 이름, 또는 saju")
    parser.add_argument("--with", dest="extras", nargs="+", choices=sorted(EXTRAS), default=[], help="더할 선택 폴더")
    parser.add_argument("--refactor", action="store_true", help="MVC 모듈을 클린 구조로 바꿀 때 (/findme-refactoring)")
    parser.add_argument("--dry-run", action="store_true", help="만들지 않고 만들 목록만 보여 준다")
    parser.add_argument("--root", type=Path, help="프로젝트 루트 (시험용)")
    args = parser.parse_args()
    try:
        root = (args.root if args.root is not None else project_root()).resolve(strict=True)
        target = resolve_target(root, args.target)
        server = target if target == root / SERVER_MODULE else (root / "backend").resolve(strict=True)
        directories, plan = build_plan(server, target, args.extras, args.refactor)
        validate(target, directories, plan, args.refactor)
        folders_only = not needs_base_files(target, args.refactor)
        if args.dry_run:
            created = [path for path in plan if not path.exists()]
            preserved = [path for path in plan if path.exists()]
        else:
            created, preserved = scaffold(directories, plan)
        print(f"대상: {target.relative_to(root).as_posix()}" + (" (이미 있는 모듈이라 폴더만)" if folders_only else ""))
        for path in created:
            print(f"{'만들 예정' if args.dry_run else '만듦'}  {path.relative_to(root).as_posix()}")
        print(f"{'만들 예정' if args.dry_run else '만듦'} {len(created)}개, 이미 있어 그대로 둠 {len(preserved)}개")
        return 0
    except (ValueError, OSError) as error:
        print(f"오류: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
