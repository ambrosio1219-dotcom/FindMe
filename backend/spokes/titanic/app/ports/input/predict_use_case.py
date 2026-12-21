# [추가 12/21] 예측 입력 포트 = 바깥(라우터)이 "이 승객이 살았을지 예측해 줘"라고 부를 때 쓰는 약속(인터페이스)
# 무엇을 할 수 있는지만 정하고, 실제 예측은 use_cases/predict_interactor.py가 맡는다
# 메서드는 app/services/predict_service.py의 PredictService를 옮겨 적은 것 (원본 app/services는 12/21 삭제)
from abc import ABC, abstractmethod


# 저장된 모델 파일이 없을 때 내는 예외. 컨트롤러가 503으로 바꾼다 (약속의 일부라 포트에 둔다)
class ModelNotReadyError(Exception):
    pass


class PredictUseCase(ABC):

    # 저장된 모델과 학습 정보를 불러온다 (없으면 ModelNotReadyError)
    @abstractmethod
    def load(self) -> None:
        ...

    # 승객 한 명의 생존 여부와 생존 확률(%) → {"survived", "survival_rate", "model_name"}
    @abstractmethod
    def predict(self, sex: str, age: int, pclass: int) -> dict:
        ...
