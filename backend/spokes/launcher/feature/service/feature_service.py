import asyncio
from datetime import datetime, timezone
from pathlib import Path

from fastapi import UploadFile

from spokes.seoul.app.service.dataset_service import DatasetError, DatasetService

# [추가 12/14] 업로드한 파일을 저장하는 폴더: backend/launcher/feature/data
# (이 파일 위치 기준이라 서버를 어느 폴더에서 실행해도 같은 곳에 저장된다)
DATA_DIR = Path(__file__).resolve().parent.parent / "data"

PREVIEW_ROWS = 100  # [추가 12/16] 미리보기로 보내는 최대 행 수 (지금 data 폴더 파일은 모두 31행 이하라 전부 보인다)
PREVIEW_ERROR = "파일은 저장했지만 내용을 읽지 못했어요. 파일이 손상됐거나 확장자와 실제 형식이 다를 수 있어요."
SEOUL_ERROR = "서울 CCTV 자료로 바꾸는 중에 문제가 생겼어요. 기존 서울 자료는 그대로 두었어요."  # [추가 12/17] 예상 못 한 오류일 때


# [추가 12/16] 열 번호 → 엑셀 열 이름: 0 → A, 25 → Z, 26 → AA
def column_letter(index: int) -> str:
    letters = ""
    index += 1
    while index:
        index, rest = divmod(index - 1, 26)
        letters = chr(ord("A") + rest) + letters
    return letters


# [추가 12/16] 칸 하나를 화면에 보일 문자열로: 빈 칸은 None, 935.0처럼 소수점 아래가 0인 실수는 "935"
# (엑셀은 숫자를 실수로 저장해서, 빈 칸이 섞인 열은 pandas가 정수도 실수로 읽는다)
def cell_text(value: object) -> str | None:
    if value is None or value == "":
        return None
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


class FeatureService:
    def __init__(self):
        self.dataset_service = DatasetService()  # [추가 12/17] 서울 CCTV 자료 변환·저장

    # [추가 12/14] 업로드한 파일을 data 폴더에 같은 이름으로 저장하고, 저장한 이름과 크기(바이트)를 돌려준다
    # 같은 이름의 파일이 이미 있으면 덮어쓴다
    # [수정 12/16] 저장한 파일의 미리보기(preview)도 같이 돌려준다. 저장은 이미 끝났으므로 읽지 못해도 업로드는 성공으로 두고
    #   안내 문구(preview_error)만 보낸다. 실제 오류 내용은 로그에만 남기고 프론트로 보내지 않는다
    async def save_upload(self, file: UploadFile) -> dict:
        # Path(...).name = 경로를 떼고 파일 이름만 남김 ("../../main.py" 같은 이름으로 data 폴더 밖에 쓰는 것을 막는다)
        filename = Path(file.filename or "").name
        content = await file.read()
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        (DATA_DIR / filename).write_bytes(content)
        try:
            # 파일 읽기는 오래 걸릴 수 있어서 다른 스레드에서 한다 (그동안 서버가 다른 요청도 처리하게)
            preview, preview_error = await asyncio.to_thread(self.read_preview, filename), None
        except Exception as error:  # 손상된 파일, 확장자와 다른 형식, 깨진 인코딩 등 읽기 실패 전부
            print(f"[피처] 미리보기 실패: {filename} ({type(error).__name__}: {error})")  # 로그
            preview, preview_error = None, PREVIEW_ERROR
        # [추가 12/17] 서울 CCTV 자료(CCTV·범죄·인구)면 모델이 읽는 모양으로 바꿔 launcher/seoul/data에 저장한다 (서울 CCTV 표에 바로 반영)
        seoul_dataset, seoul_error = None, None
        try:
            seoul_dataset = await asyncio.to_thread(self.dataset_service.save_upload, DATA_DIR / filename)
        except DatasetError as error:  # 서울 자료로 보이지만 연도·형식이 맞지 않음 (화면용 문구)
            seoul_error = str(error)
        except Exception as error:
            print(f"[피처] 서울 자료 변환 실패: {filename} ({type(error).__name__}: {error})")  # 로그
            seoul_error = SEOUL_ERROR
        return {
            "filename": filename, "size": len(content), "preview": preview, "preview_error": preview_error,
            "seoul_dataset": seoul_dataset, "seoul_error": seoul_error,
        }

    # [추가 12/17] data 폴더에 저장된 파일 목록 (이름·크기·저장 시각). 최근에 저장한 파일부터
    # data 폴더가 아직 없으면(업로드한 적 없음, 운영 서버) 빈 목록
    def list_files(self) -> list[dict]:
        if not DATA_DIR.is_dir():
            return []
        files = [(path.name, path.stat()) for path in DATA_DIR.iterdir() if path.is_file()]
        files.sort(key=lambda item: item[1].st_mtime, reverse=True)
        return [
            {"filename": name, "size": stat.st_size, "uploaded_at": datetime.fromtimestamp(stat.st_mtime, timezone.utc)}
            for name, stat in files
        ]

    # [추가 12/16] data 폴더의 파일을 읽어 미리보기를 만든다. 머리글을 짐작하지 않고(header=None) 파일 그대로 읽는다
    #   엑셀(.xls·.xlsx): python-calamine 엔진으로 첫 번째 시트만 읽는다
    #   CSV: UTF-8로 읽고, 안 되면 CP949(한글 윈도우 엑셀이 CSV를 저장하는 인코딩)로 다시 읽는다
    # pandas는 여기서 불러온다: 서버가 켜질 때(import main) 무거운 라이브러리를 불러오지 않게
    def read_preview(self, filename: str) -> dict:
        import pandas as pd

        path = DATA_DIR / filename
        if path.suffix.lower() == ".csv":
            sheet_name, sheet_count = None, 1
            try:
                table = pd.read_csv(path, header=None, dtype=str, keep_default_na=False, encoding="utf-8-sig")
            except UnicodeDecodeError:
                table = pd.read_csv(path, header=None, dtype=str, keep_default_na=False, encoding="cp949")
        else:
            with pd.ExcelFile(path, engine="calamine") as workbook:
                sheet_name, sheet_count = workbook.sheet_names[0], len(workbook.sheet_names)
                table = workbook.parse(sheet_name, header=None)
        table = table.astype(object).where(table.notna(), None)  # 빈 칸(NaN)을 None으로
        print(f"[피처] 미리보기: {filename} · {table.shape[0]}행 · {table.shape[1]}열")  # 로그
        return {
            "sheet_name": sheet_name,
            "sheet_count": sheet_count,
            "row_count": table.shape[0],
            "column_count": table.shape[1],
            "columns": [column_letter(index) for index in range(table.shape[1])],
            "rows": [[cell_text(value) for value in row] for row in table.head(PREVIEW_ROWS).itertuples(index=False)],
        }
