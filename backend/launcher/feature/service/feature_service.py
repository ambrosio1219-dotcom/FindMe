from pathlib import Path

from fastapi import UploadFile

# [추가 12/14] 업로드한 파일을 저장하는 폴더: backend/launcher/feature/data
# (이 파일 위치 기준이라 서버를 어느 폴더에서 실행해도 같은 곳에 저장된다)
DATA_DIR = Path(__file__).resolve().parent.parent / "data"


class FeatureService:
    def __init__(self):
        pass

    # [추가 12/14] 업로드한 파일을 data 폴더에 같은 이름으로 저장하고, 저장한 이름과 크기(바이트)를 돌려준다
    # 같은 이름의 파일이 이미 있으면 덮어쓴다
    async def save_upload(self, file: UploadFile) -> dict:
        # Path(...).name = 경로를 떼고 파일 이름만 남김 ("../../main.py" 같은 이름으로 data 폴더 밖에 쓰는 것을 막는다)
        filename = Path(file.filename or "").name
        content = await file.read()
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        (DATA_DIR / filename).write_bytes(content)
        return {"filename": filename, "size": len(content)}
