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


# [추가 12/14] POST /feature/upload 응답 모양 (프론트 components/file-upload.tsx의 UploadResult 타입과 필드명 일치)
# filename = data 폴더에 저장된 파일 이름, size = 저장한 크기(바이트)
class UploadResult(BaseModel):
    filename: str
    size: int
    preview: FilePreview | None  # [추가 12/16] 파일 내용 미리보기. 읽지 못하면 None
    preview_error: str | None  # [추가 12/16] 읽지 못했을 때 화면에 보여 줄 안내 문구 (읽었으면 None)


class FeatureModel:
    def __init__(self):
        pass
