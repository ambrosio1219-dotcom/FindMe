# [추가 12/22] feature API 응답 모양 (model/feature_model.py에서 옮김). 라우터만 쓴다
from datetime import datetime
from typing import Literal

from pydantic import BaseModel


# [추가 12/16] 업로드한 파일 미리보기 (프론트 components/file-upload.tsx의 FilePreview 타입과 필드명 일치)
# 머리글을 짐작하지 않고 파일을 그대로 보여 준다: 열 이름은 엑셀처럼 A, B, C …, 행은 파일의 1행부터
class FilePreview(BaseModel):
    sheet_name: str | None  # 엑셀이면 읽은 시트(첫 번째 시트) 이름, CSV면 None
    sheet_count: int  # 엑셀 시트 수 (CSV는 1)
    row_count: int  # 파일 전체 행 수
    column_count: int  # 전체 열 수
    columns: list[str]  # 열 이름 A, B, C …
    rows: list[list[str | None]]  # 앞에서부터 최대 100행. 빈 칸은 None, 값은 화면에 보일 문자열


# [추가 12/17] 업로드한 파일이 서울 CCTV 자료여서 변환해 backend/spokes/workspace/seoul/data에 저장했을 때 (프론트 SeoulDataset 타입과 일치)
class SeoulDataset(BaseModel):
    dataset: Literal["cctv", "crime", "population"]  # 어떤 자료로 알아봤는지
    saved_as: str  # seoul/data에 저장한 이름 (cctv.xlsx, crime.csv, population.csv)


# [추가 12/14] POST /feature/upload 응답 모양 (프론트 components/file-upload.tsx의 UploadResult 타입과 필드명 일치)
# filename = data 폴더에 저장된 파일 이름, size = 저장한 크기(바이트)
class UploadResult(BaseModel):
    filename: str
    size: int
    preview: FilePreview | None  # [추가 12/16] 파일 내용 미리보기. 읽지 못하면 None
    preview_error: str | None  # [추가 12/16] 읽지 못했을 때 화면에 보여 줄 안내 문구 (읽었으면 None)
    seoul_dataset: SeoulDataset | None  # [추가 12/17] 서울 CCTV 자료로 변환·저장했으면 그 정보, 서울 자료가 아니면 None
    seoul_error: str | None  # [추가 12/17] 서울 자료로 보이지만 저장하지 않은 이유 (화면용 문구). 기존 seoul/data 파일은 그대로


# [추가 12/17] GET /feature/files 응답 항목 = data 폴더에 저장된 파일 하나 (프론트 components/file-upload.tsx의 StoredFile 타입과 필드명 일치)
class StoredFile(BaseModel):
    filename: str
    size: int  # 바이트
    uploaded_at: datetime  # 마지막으로 저장된 시각(UTC). 같은 이름으로 다시 올리면 바뀐다
