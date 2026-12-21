# [추가 12/21] 타이타닉 API 요청·응답 모양(Pydantic 모델)을 모아 두는 곳
# 클래스 정의는 domain/entities/processing_model.py에 있고, 여기서는 불러오기만 한다
# 점 6개: schema → v1 → api → inbound → adapter → titanic
from ......domain.entities.processing_model import (
    FeatureDiagnosis,
    ModelScore,
    PredictRequest,
    PredictResult,
    PreprocessRequest,
    PreprocessResult,
    SurvivalPrediction,
    TitanicStat,
)

# 밖(라우터)에서 가져다 쓰라고 내보내는 이름 목록. 여기서 쓰지 않아도 "안 쓰는 import" 경고가 나지 않는다
__all__ = [
    "FeatureDiagnosis",
    "ModelScore",
    "PredictRequest",
    "PredictResult",
    "PreprocessRequest",
    "PreprocessResult",
    "SurvivalPrediction",
    "TitanicStat",
]
