# [추가 12/16] 05 생존 예측 모델 만들기: 화면에서 입력받는 등급·성별·나이 3개 피처로, 등록된 학습 전략을 모두 같은
# 5겹 교차검증으로 비교하고, 생존 확률(predict_proba)을 낼 수 있고 과적합되지 않은 전략 중 평균 정확도 1등을
# train.csv 전체로 학습해 저장한다
#   data/predict_model.joblib = 학습한 파이프라인(전처리 + 모델) 통째로
#   data/predict_model.json   = 학습 정보(피처 순서, 전략별 점수, 기준선, 하이퍼파라미터, 라이브러리 버전, 학습 일시)
# POST /predict(PredictInteractor)는 저장된 파일만 읽고, 요청 중에 학습하지 않는다
# 실행: backend 폴더에서 python -m spokes.workspace.titanic.train_predict_model
# 전략·피처·전처리를 바꿨으면 다시 실행하고, 바뀐 두 파일을 같이 커밋한다
# 실행 중인 서버는 모델을 처음 한 번만 불러오므로, 다시 학습한 뒤에는 백엔드 서버를 재시작해야 새 모델을 쓴다
import json
from datetime import datetime
from statistics import fmean, pstdev

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

# [수정 12/21] 옛 app/services 대신 인터랙터 + CSV 저장소 (모델 경로도 저장소 파일에 있다)
from spokes.workspace.titanic.adapter.outbound.repositories.titanic_csv_repository import META_PATH, MODEL_PATH, TitanicCsvRepository
from spokes.workspace.titanic.use_cases.interactors.extract_interactor import ExtractInteractor
from spokes.workspace.titanic.use_cases.interactors.titanic_interactor import TitanicInteractor
from spokes.workspace.titanic.domain.strategies.learning_strategy import LearningStrategy

FEATURES = ["Pclass", "Sex", "Age"]  # 추론 때도 이 순서로 넣도록 json에 저장한다
# 과적합 기준: 학습 정확도가 검증(교차검증 평균) 정확도보다 2%p 넘게 높으면 후보에서 뺀다
# 2026-12-16 결과: DecisionTree 8.42%p·RandomForest 7.75%p(나이 1세 차이에 확률이 수십 %씩 출렁임) → 제외,
#                 LogisticRegression 1.01%p·NaiveBayes 0.00%p·SVM 0.90%p → 통과
MAX_OVERFIT_GAP = 0.02


# 기준선: 전부 "사망"(가장 많은 쪽)으로 찍는 모델. 같은 분할·지표로 비교하려고 전략 모양으로 둔다 (후보 목록에는 넣지 않음)
class BaselineStrategy(LearningStrategy):
    def __init__(self):
        super().__init__("Baseline")

    def create_model(self):
        return DummyClassifier(strategy="most_frequent")


# train.csv → 피처 표와 정답. 나이 결측 177명은 NaN으로 두고 파이프라인이 채운다 (원본 파일은 바꾸지 않음)
def load_training_data() -> tuple[pd.DataFrame, pd.Series]:
    rows = ExtractInteractor(TitanicCsvRepository()).read_train()
    train = pd.DataFrame(
        {
            "Pclass": [int(row["Pclass"]) for row in rows],
            "Sex": [row["Sex"] for row in rows],
            "Age": [float(row["Age"]) if row["Age"] else np.nan for row in rows],
        },
        columns=FEATURES,
    )
    label = pd.Series([int(row["Survived"]) for row in rows], name="Survived")
    # 검증: 화면 입력과 같은 범위의 값만 있어야 학습·추론이 같은 조건이 된다
    if not set(train["Sex"]) <= {"male", "female"} or not set(train["Pclass"]) <= {1, 2, 3}:
        raise ValueError("train.csv에 알 수 없는 성별·등급 값이 있습니다.")
    if not train["Age"].dropna().between(0, 100).all() or not set(label) <= {0, 1}:
        raise ValueError("train.csv에 0~100을 벗어난 나이나 0·1이 아닌 정답이 있습니다.")
    return train, label


# 전처리. 파이프라인 안에 있어서 교차검증 때는 접기마다 학습 부분에서만 통계값(중앙값·평균·표준편차)을 배운다 → 데이터 누수 없음
#   성별(명목) → 원-핫 인코딩, 객실 등급(서열) → 표준화
#   나이(비율) → 결측은 중앙값으로 채우고 "나이 모름" 표시 열을 더한 뒤 표준화
#     "나이 모름" 열: 결측 177명이 실제 중앙값 나이(28세) 승객과 섞이지 않게 구분한다. 화면 입력은 나이가 항상 있어서 추론 때는 늘 0
def build_preprocessing() -> ColumnTransformer:
    age = Pipeline([
        ("impute", SimpleImputer(strategy="median", add_indicator=True)),
        ("scale", StandardScaler()),
    ])
    return ColumnTransformer(
        [
            ("nominal", OneHotEncoder(handle_unknown="ignore"), ["Sex"]),
            ("ordinal", StandardScaler(), ["Pclass"]),
            ("ratio", age, ["Age"]),
        ],
        sparse_threshold=0.0,
    )


# 전략 하나의 점수: 교차검증(검증) 정확도와, 전체로 학습한 뒤 같은 데이터로 잰 학습 정확도
# 학습 정확도 − 검증 평균 = 과적합 정도. 크면 학습 데이터의 소수 승객에 맞춰져서 나이 1세 차이에도 확률이 크게 출렁인다
def score(strategy: LearningStrategy, train: pd.DataFrame, label: pd.Series) -> dict:
    folds = strategy.cross_validate(train, label, build_preprocessing())
    pipeline = strategy.create_pipeline(build_preprocessing())
    train_accuracy = float((pipeline.fit(train, label).predict(train) == label).mean())
    return {
        "name": strategy.name,
        "fold_scores": folds,
        "accuracy_mean": round(fmean(folds), 4),
        "accuracy_std": round(pstdev(folds), 4),
        "train_accuracy": round(train_accuracy, 4),
        "overfit_gap": round(train_accuracy - fmean(folds), 4),
        "has_predict_proba": hasattr(pipeline, "predict_proba"),
    }


# 학습: 전략 비교 → 후보 고르기 → 1등을 train.csv 전체로 학습. 저장은 하지 않는다 (테스트도 이 함수로 다시 학습해 본다)
def train_model() -> tuple[Pipeline, dict]:
    train, label = load_training_data()
    strategies = TitanicInteractor(TitanicCsvRepository()).strategies
    scores = [score(strategy, train, label) for strategy in strategies]
    baseline = score(BaselineStrategy(), train, label)

    # 후보: ① 생존 확률을 화면에 보여 줘야 해서 predict_proba가 있는 전략 (SVM은 SVC(probability=False)라 빠짐)
    #       ② 과적합(학습 − 검증 차이)이 MAX_OVERFIT_GAP 이하인 전략. 그중 검증 평균 정확도 1등
    candidates = [item for item in scores if item["has_predict_proba"] and item["overfit_gap"] <= MAX_OVERFIT_GAP]
    if not candidates:
        raise RuntimeError("확률을 낼 수 있고 과적합되지 않은 전략이 없습니다.")
    best = max(candidates, key=lambda item: item["accuracy_mean"])
    if best["accuracy_mean"] <= baseline["accuracy_mean"]:
        raise RuntimeError(f"{best['name']}이(가) 기준선보다 낫지 않습니다.")

    strategy = next(item for item in strategies if item.name == best["name"])
    pipeline = strategy.create_pipeline(build_preprocessing())
    pipeline.fit(train, label)

    meta = {
        "model_name": best["name"],
        "features": FEATURES,
        "trained_at": datetime.now().isoformat(timespec="seconds"),
        "data": {"file": "train.csv", "rows": len(train), "survived": int(label.sum()), "age_missing": int(train["Age"].isna().sum())},
        "selection": f"predict_proba가 있고 과적합(학습 − 검증 정확도)이 {MAX_OVERFIT_GAP * 100:g}%p 이하인 전략 중 "
                     "5겹 교차검증 평균 정확도 1등 (상위 모델 차이가 표준편차보다 작으면 우열은 단정하지 않음)",
        "max_overfit_gap": MAX_OVERFIT_GAP,
        "cv": {"method": "StratifiedKFold", "n_splits": 5, "shuffle": True, "random_state": 42, "scoring": "accuracy"},
        "baseline": baseline,
        "scores": sorted(scores, key=lambda item: item["accuracy_mean"], reverse=True),
        "hyperparameters": pipeline.named_steps["model"].get_params(),
        "sklearn_version": sklearn.__version__,
        "pandas_version": pd.__version__,
        "joblib_version": joblib.__version__,
    }
    return pipeline, meta


# 학습한 모델과 학습 정보를 data 폴더에 저장하고, 전략별 점수를 터미널에 보여 준다
def main() -> None:
    pipeline, meta = train_model()
    joblib.dump(pipeline, MODEL_PATH)
    META_PATH.write_text(json.dumps(meta, ensure_ascii=False, indent=2, default=str) + "\n", encoding="utf-8")
    for item in meta["scores"]:
        excluded = [] if item["has_predict_proba"] else ["확률 없음"]
        excluded += ["과적합"] if item["overfit_gap"] > MAX_OVERFIT_GAP else []
        print(f"{item['name']:20s} 검증 {item['accuracy_mean'] * 100:6.2f}% (±{item['accuracy_std'] * 100:.2f})"
              f" · 학습 {item['train_accuracy'] * 100:6.2f}% (차이 {item['overfit_gap'] * 100:5.2f}%p)"
              f"{'  ← 후보 제외: ' + ', '.join(excluded) if excluded else ''}")
    print(f"{'기준선':20s} {meta['baseline']['accuracy_mean'] * 100:6.2f}%")
    print(f"저장: {MODEL_PATH.name} ({meta['model_name']}), {META_PATH.name}")


if __name__ == "__main__":
    main()
