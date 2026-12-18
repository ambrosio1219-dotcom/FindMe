"""naming-convention.md 규칙: backend/ 아래 새 빈 .py 파일에 파스칼 표기 클래스 골격을 넣는다.

- 훅 모드(기본): Claude Code PostToolUse 훅이 stdin으로 넘긴 file_path를 처리한다.
- 감시 모드(--watch): IDE에서 새로 만든 빈 .py 파일을 1초 간격으로 감지해 처리한다.
"""

import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"
SKIP_DIRS = {"__pycache__", ".venv", "venv", "node_modules", ".git"}


def to_class_name(stem: str) -> str:
    return "".join(part[:1].upper() + part[1:] for part in stem.split("_") if part)


def is_target(path: Path) -> bool:
    if path.suffix != ".py" or path.name == "__init__.py" or path.stem.endswith("_controller"):
        return False
    try:
        rel = path.resolve().relative_to(BACKEND)
    except ValueError:
        return False
    return not any(part in SKIP_DIRS for part in rel.parts)


def fill(path: Path) -> bool:
    if not is_target(path) or not path.is_file():
        return False
    if path.read_text(encoding="utf-8").strip():
        return False
    class_name = to_class_name(path.stem)
    path.write_text(f"class {class_name}:\n\n    def __init__(self):\n        pass\n", encoding="utf-8")
    return True


def scan() -> set[Path]:
    found = set()
    for dir_path, dir_names, file_names in os.walk(BACKEND):
        dir_names[:] = [d for d in dir_names if d not in SKIP_DIRS]
        found.update(Path(dir_path) / f for f in file_names if f.endswith(".py"))
    return found


def watch() -> None:
    # 시작할 때 이미 있던 파일은 seen에 들어가므로, 규칙 전에 만든 빈 파일은 채우지 않는다
    seen = scan()
    print(f"naming-convention 감시 시작: {BACKEND}", flush=True)
    while True:
        time.sleep(1)
        current = scan()
        for path in current - seen:
            if fill(path):
                print(f"클래스 골격 생성: {path.relative_to(ROOT)}", flush=True)
        seen = current


def run_hook() -> None:
    payload = json.loads(sys.stdin.buffer.read().decode("utf-8-sig"))
    file_path = payload.get("tool_input", {}).get("file_path")
    if file_path and fill(Path(file_path)):
        print(json.dumps({"systemMessage": f"naming-convention: {Path(file_path).name}에 클래스 골격을 넣었습니다."}))


if __name__ == "__main__":
    if "--watch" in sys.argv:
        watch()
    else:
        run_hook()
