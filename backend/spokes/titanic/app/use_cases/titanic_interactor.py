# [추가 12/21] 학습 구현(인터랙터) = 입력 포트 TitanicUseCase가 약속한 흐름(전처리 → 모델 선택 → 학습 → 예측 → 제출)을 하는 곳
# 몸통은 app/services/titanic_service.py의 TitanicService를 복사한 것 (원본 app/services는 12/21 삭제)
# [원본과 다른 곳] CSV를 직접 읽지 않고 출력 포트(TitanicRepositoryPort)에 부탁한다 (원본은 services/extract_service.py의 함수를 부름)
#   예: TitanicInteractor(TitanicCsvRepository())
from pathlib import Path
import csv

import pandas as pd

from ...domain.entities.titanic_model import TitanicModel
from ..ports.input.titanic_use_case import TitanicUseCase
from ..ports.output.titanic_repository_port import TitanicRepositoryPort

from ...domain.strategies.learning_strategy import LearningStrategy
from ...domain.strategies.decision_tree_strategy import DecisionTreeStrategy
from ...domain.strategies.random_forest_strategy import RandomForestStrategy
from ...domain.strategies.logistic_regression_strategy import LogisticRegressionStrategy
from ...domain.strategies.naive_bayes_strategy import NaiveBayesStrategy
from ...domain.strategies.svm_strategy import SvmStrategy


class TitanicInteractor(TitanicUseCase):
    """Context: organizes the workflow and delegates algorithms to strategies."""

    FEATURE_COLUMNS = [
        "Pclass", "Gender", "Title", "AgeGroup", "FareBand", "Embarked",
    ]

    def __init__(self, repository: TitanicRepositoryPort):
        self.repository = repository  # [원본과 다른 곳] 데이터를 읽어 줄 저장소

        self.train: pd.DataFrame | None = None
        self.label: pd.Series | None = None
        self.test: pd.DataFrame | None = None
        self.test_ids: list[int] = []

        self.strategy: LearningStrategy | None = None
        self.estimator = None
        self.predictions: list[int] | None = None

        # XgboostStrategy는 아직 빈 자리(xgboost 미설치)라 목록에서 뺐다. 채우면 여기에 다시 넣는다
        self.strategies = [
            DecisionTreeStrategy(),
            RandomForestStrategy(),
            LogisticRegressionStrategy(),
            NaiveBayesStrategy(),
            SvmStrategy(),
        ]

    @staticmethod
    def encode_row(row: dict[str, str]) -> dict[str, int]:
        return TitanicModel.from_row(row).to_features()

    def preprocess(self) -> None:
        """Load CSV files and encode each passenger."""
        train_rows = self.repository.read_rows("train.csv")  # [원본과 다른 곳] 원본: read_train()
        test_rows = self.repository.read_rows("test.csv")  # [원본과 다른 곳] 원본: read_csv("test.csv")

        train = pd.DataFrame(
            [self.encode_row(row) for row in train_rows],
            columns=self.FEATURE_COLUMNS,
        )
        test = pd.DataFrame(
            [self.encode_row(row) for row in test_rows],
            columns=self.FEATURE_COLUMNS,
        )
        label = pd.Series(
            [int(row["Survived"]) for row in train_rows],
            name="Survived",
        )
        test_ids = [int(row["PassengerId"]) for row in test_rows]

        self.train, self.test, self.label, self.test_ids = (
            train, test, label, test_ids
        )
        self.estimator = None
        self.predictions = None

    def modeling(self, strategy: LearningStrategy) -> None:
        """Select or replace the learning strategy."""
        self.strategy = strategy
        self.estimator = None
        self.predictions = None

    def learning(
        self, strategy: LearningStrategy | None = None
    ) -> dict[str, float]:
        """Evaluate one strategy, or every strategy in self.strategies if none has been selected."""
        self._require_preprocessed()

        selected = strategy if strategy is not None else self.strategy
        strategies = [selected] if selected is not None else self.strategies

        return {
            strategy.name: float(strategy.execute(self.train, self.label))
            for strategy in strategies
        }

    def postprocessing(
        self, strategy: LearningStrategy | None = None
    ) -> list[int]:
        """Fit the selected strategy on the full train set and predict."""
        self._require_preprocessed()

        selected = strategy if strategy is not None else self.strategy
        if selected is None:
            raise RuntimeError("modeling()으로 학습 전략을 먼저 선택하세요.")

        estimator = selected.create_pipeline()
        estimator.fit(self.train, self.label)
        predictions = [int(value) for value in estimator.predict(self.test)]

        self.strategy = selected
        self.estimator = estimator
        self.predictions = predictions

        return predictions

    def submit(
        self, output_path: str | Path | None = None
    ) -> list[dict[str, int]]:
        """Return Kaggle submission data; optionally save it to a local CSV."""
        if self.predictions is None:
            raise RuntimeError("postprocessing()을 먼저 실행하세요.")

        rows = [
            {"PassengerId": passenger_id, "Survived": survived}
            for passenger_id, survived in zip(self.test_ids, self.predictions)
        ]

        if output_path is not None:
            with Path(output_path).open(
                "w", encoding="utf-8", newline=""
            ) as file:
                writer = csv.DictWriter(
                    file, fieldnames=["PassengerId", "Survived"]
                )
                writer.writeheader()
                writer.writerows(rows)

        return rows

    def _require_preprocessed(self) -> None:
        if self.train is None or self.test is None or self.label is None:
            raise RuntimeError("preprocess()를 먼저 실행하세요.")
