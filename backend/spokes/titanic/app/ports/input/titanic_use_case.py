# [추가 12/21] 학습 입력 포트 = 바깥(학습 스크립트)이 "전처리 → 모델 선택 → 학습 → 예측 → 제출"을 부를 때 쓰는 약속(인터페이스)
# 무엇을 할 수 있는지만 정하고, 실제 흐름은 use_cases/titanic_interactor.py가 맡는다
# 메서드는 app/services/titanic_service.py의 TitanicService 공개 메서드를 옮겨 적은 것 (원본 app/services는 12/21 삭제)
from abc import ABC, abstractmethod
from pathlib import Path

from ....domain.strategies.learning_strategy import LearningStrategy


class TitanicUseCase(ABC):

    # 학습·테스트 데이터를 읽어 승객마다 피처로 바꾼다
    @abstractmethod
    def preprocess(self) -> None:
        ...

    # 학습 전략(알고리즘)을 고르거나 바꾼다
    @abstractmethod
    def modeling(self, strategy: LearningStrategy) -> None:
        ...

    # 전략 하나(또는 고른 전략이 없으면 등록된 전략 전부)를 교차검증해 {전략 이름: 정확도}
    @abstractmethod
    def learning(self, strategy: LearningStrategy | None = None) -> dict[str, float]:
        ...

    # 고른 전략으로 학습 데이터 전체를 학습해 테스트 데이터를 예측한다
    @abstractmethod
    def postprocessing(self, strategy: LearningStrategy | None = None) -> list[int]:
        ...

    # Kaggle 제출 형식 [{"PassengerId", "Survived"}]. 경로를 주면 CSV로도 저장한다
    @abstractmethod
    def submit(self, output_path: str | Path | None = None) -> list[dict[str, int]]:
        ...
