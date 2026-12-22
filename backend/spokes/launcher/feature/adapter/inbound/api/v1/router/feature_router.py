# [수정 12/22] feature 라우터(입력 어댑터) (controller/feature_controller.py에서 옮김). 라우터가 인터랙터에 저장소와 서울 자료 유스케이스를 끼워 조립한다
from fastapi import APIRouter, HTTPException, UploadFile

from spokes.workspace.seoul.adapter.outbound.repositories.dataset_file_repository import DatasetFileRepository
from spokes.workspace.seoul.use_cases.interactors.dataset_interactor import DatasetInteractor

from ......use_cases.interactors.feature_interactor import FeatureInteractor
from ......use_cases.ports.input_port import InputPort
from .....outbound.repositories.feature_repository import FeatureRepository
from ..schema.feature_schema import StoredFile, UploadResult

router = APIRouter(prefix="/feature")
# [추가 12/17] 조회 전용 라우터: main.py가 require_frontend 없이 연결한다
# 브라우저는 같은 주소로 보내는 GET에 Origin 헤더를 붙이지 않아서, router(require_frontend 걸림)에 두면 화면에서 403이 난다
read_router = APIRouter(prefix="/feature")
service: InputPort = FeatureInteractor(FeatureRepository(), DatasetInteractor(DatasetFileRepository()))

@router.get("")
def feature():
    return {"message": "Feature endpoint"}

# [추가 12/14] 피처 작업 파일 업로드: POST /feature/upload 에 CSV·XLS·XLSX 파일 하나(폼 필드 이름 file)를 보내면
# backend/spokes/launcher/feature/data 에 저장한다. 저장은 유스케이스가 하고, 여기서는 받기·검사·유스케이스 호출만
# UploadFile = 브라우저가 multipart/form-data로 보낸 파일을 받는 FastAPI 타입 (python-multipart 패키지가 필요)
@router.post("/upload", response_model=UploadResult)
async def upload_feature_file(file: UploadFile):
    # [수정 12/14] .xls(엑셀 97-2003)도 허용. endswith에 튜플을 주면 그중 하나로 끝나는지 검사한다
    # [수정 12/16] .xlsx(엑셀 2007 이후)도 허용. 저장만 하므로 엑셀을 읽는 패키지는 필요 없다
    if not (file.filename or "").lower().endswith((".csv", ".xls", ".xlsx")):
        raise HTTPException(400, "CSV·XLS·XLSX 파일만 올릴 수 있어요.")
    return await service.save_upload(file)

# [추가 12/17] 업로드된 파일 목록: GET /feature/files → data 폴더의 파일 이름·크기·저장 시각 (최근 것부터)
@read_router.get("/files", response_model=list[StoredFile])
def list_feature_files():
    return service.list_files()
