# [추가 12/22] feature 저장소(출력 어댑터) = 업로드한 파일을 data 폴더에 저장하고 읽는 곳 (옛 service/feature_service.py에서 파일을 다루는 부분)
from datetime import datetime, timezone
from pathlib import Path

from ....domain.services.preview_service import PREVIEW_ROWS, cell_text, column_letter
from ....use_cases.ports.repository_port import RepositoryPort

# [추가 12/14] 업로드한 파일을 저장하는 폴더: backend/spokes/launcher/feature/data
# (이 파일 위치 기준이라 서버를 어느 폴더에서 실행해도 같은 곳에 저장된다)
# parents[0] = repositories, [1] = outbound, [2] = adapter, [3] = feature
DATA_DIR = Path(__file__).resolve().parents[3] / "data"


class FeatureRepository(RepositoryPort):

    def __init__(self):
        pass

    def save_file(self, filename: str, content: bytes) -> Path:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        path = DATA_DIR / filename
        path.write_bytes(content)
        return path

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
