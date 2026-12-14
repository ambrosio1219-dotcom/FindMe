from pydantic import BaseModel


# [추가 12/14] POST /feature/upload 응답 모양 (프론트 components/file-upload.tsx의 UploadResult 타입과 필드명 일치)
# filename = data 폴더에 저장된 파일 이름, size = 저장한 크기(바이트)
class UploadResult(BaseModel):
    filename: str
    size: int


class FeatureModel:
    def __init__(self):
        pass
