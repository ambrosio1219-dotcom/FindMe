# [추가 12/22] feature 인터랙터 = 업로드한 파일 저장 → 미리보기 → 서울 자료 변환의 순서 (옛 service/feature_service.py의 FeatureService)
# 저장소와 서울 자료 유스케이스는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
import asyncio
from pathlib import Path

from spokes.workspace.seoul.domain.services.dataset_converter import DatasetError
from spokes.workspace.seoul.use_cases.ports.input_port import DatasetUseCase

from ..ports.input_port import InputPort, UploadedFile
from ..ports.repository_port import RepositoryPort

PREVIEW_ERROR = "파일은 저장했지만 내용을 읽지 못했어요. 파일이 손상됐거나 확장자와 실제 형식이 다를 수 있어요."
SEOUL_ERROR = "서울 CCTV 자료로 바꾸는 중에 문제가 생겼어요. 기존 서울 자료는 그대로 두었어요."  # [추가 12/17] 예상 못 한 오류일 때


class FeatureInteractor(InputPort):

    def __init__(self, repository: RepositoryPort, dataset_service: DatasetUseCase):
        self.repository = repository
        self.dataset_service = dataset_service  # [추가 12/17] 서울 CCTV 자료 변환·저장

    # [추가 12/14] 업로드한 파일을 data 폴더에 같은 이름으로 저장하고, 저장한 이름과 크기(바이트)를 돌려준다
    # 같은 이름의 파일이 이미 있으면 덮어쓴다
    # [수정 12/16] 저장한 파일의 미리보기(preview)도 같이 돌려준다. 저장은 이미 끝났으므로 읽지 못해도 업로드는 성공으로 두고
    #   안내 문구(preview_error)만 보낸다. 실제 오류 내용은 로그에만 남기고 프론트로 보내지 않는다
    async def save_upload(self, file: UploadedFile) -> dict:
        # Path(...).name = 경로를 떼고 파일 이름만 남김 ("../../main.py" 같은 이름으로 data 폴더 밖에 쓰는 것을 막는다)
        filename = Path(file.filename or "").name
        content = await file.read()
        path = self.repository.save_file(filename, content)
        try:
            # 파일 읽기는 오래 걸릴 수 있어서 다른 스레드에서 한다 (그동안 서버가 다른 요청도 처리하게)
            preview, preview_error = await asyncio.to_thread(self.repository.read_preview, filename), None
        except Exception as error:  # 손상된 파일, 확장자와 다른 형식, 깨진 인코딩 등 읽기 실패 전부
            print(f"[피처] 미리보기 실패: {filename} ({type(error).__name__}: {error})")  # 로그
            preview, preview_error = None, PREVIEW_ERROR
        # [추가 12/17] 서울 CCTV 자료(CCTV·범죄·인구)면 모델이 읽는 모양으로 바꿔 workspace/seoul/data에 저장한다 (서울 CCTV 표에 바로 반영)
        seoul_dataset, seoul_error = None, None
        try:
            seoul_dataset = await asyncio.to_thread(self.dataset_service.save_upload, path)
        except DatasetError as error:  # 서울 자료로 보이지만 연도·형식이 맞지 않음 (화면용 문구)
            seoul_error = str(error)
        except Exception as error:
            print(f"[피처] 서울 자료 변환 실패: {filename} ({type(error).__name__}: {error})")  # 로그
            seoul_error = SEOUL_ERROR
        return {
            "filename": filename, "size": len(content), "preview": preview, "preview_error": preview_error,
            "seoul_dataset": seoul_dataset, "seoul_error": seoul_error,
        }

    def list_files(self) -> list[dict]:
        return self.repository.list_files()
