from abc import ABC, abstractmethod
import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.model_selection import StratifiedKFold, cross_val_score

from sklearn.model_selection import cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
# ABC (ABstract Class)
# 상위
class LearningStrategy(ABC):
    def __init__(self, name: str):
        self.name = name

    @abstractmethod
    def create_model(self):
        """Return a new scikit-learn estimator."""

    # [수정 12/16] preprocessing을 넘기면 그 전처리를 쓴다 (05 생존 예측 모델은 등급·성별·나이 3개 피처라 전처리가 다르다)
    #   안 넘기면 지금까지처럼 피처 6개(TitanicService.FEATURE_COLUMNS)용 전처리
    def create_pipeline(self, preprocessing: ColumnTransformer | None = None) -> Pipeline:
        if preprocessing is None:
            preprocessing = ColumnTransformer(
                [
                    ("nominal", OneHotEncoder(handle_unknown="ignore"),
                     ["Gender", "Title", "Embarked"]),
                    ("ordinal", StandardScaler(),
                     ["Pclass", "AgeGroup", "FareBand"]),
                ],
                sparse_threshold=0.0,
            )
        return Pipeline([
            ("preprocessing", preprocessing),
            ("model", self.create_model()),
        ])

    # [추가 12/16] 5겹 교차검증의 접기(fold)별 정확도. 성능 비교 결과 파일(evaluate_titanic.py)이 평균·표준편차를 내려고 쓴다
    # [수정 12/16] preprocessing은 create_pipeline과 같음 (05 생존 예측 모델도 같은 분할·지표로 비교하려고)
    def cross_validate(
        self, train: pd.DataFrame, label: pd.Series, preprocessing: ColumnTransformer | None = None
    ) -> list[float]:
        cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
        scores = cross_val_score(
            self.create_pipeline(preprocessing), train, label,
            cv=cv, scoring="accuracy", error_score="raise",
        )
        return scores.tolist()

    def execute(self, train: pd.DataFrame, label: pd.Series) -> float:
        return float(np.mean(self.cross_validate(train, label)))