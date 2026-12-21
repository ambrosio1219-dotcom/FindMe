# [추가 12/21] 예측 구현(인터랙터) = 입력 포트 PredictUseCase가 약속한 일을 하는 곳
# 몸통은 app/services/predict_service.py의 PredictService를 복사한 것 (원본 app/services는 12/21 삭제)
# 요청 중에 학습하지 않고, 저장된 모델 파일을 처음 한 번만 불러와 계속 다시 쓴다
# [원본과 다른 곳] 모델 파일 경로는 만드는 쪽이 넘긴다 (원본은 services/extract_service.py의 DATA_DIR를 기본값으로 씀)
#   예: from ...adapter.outbound.repository.titanic_csv_repository import DATA_DIR
#       PredictInteractor(DATA_DIR / "predict_model.joblib", DATA_DIR / "predict_model.json")
#   그래서 이 파일은 파일 위치(바깥)를 모른다
import json
from pathlib import Path

from ..ports.input.predict_use_case import ModelNotReadyError, PredictUseCase


class PredictInteractor(PredictUseCase):
    def __init__(self, model_path: Path, meta_path: Path):
        self.model_path = model_path  # 학습한 파이프라인(전처리 + 모델) 통째로 (predict_model.joblib)
        self.meta_path = meta_path  # 학습 정보: 피처 순서, 교차검증 점수, 기준선, 하이퍼파라미터, 라이브러리 버전 (predict_model.json)
        self.pipeline = None  # 첫 예측 때 불러온 모델
        self.meta: dict = {}

    # 저장된 모델과 학습 정보를 불러온다
    # joblib(→ 모델을 풀면서 sklearn까지)은 여기서 불러온다: 서버가 켜질 때(import main) 학습 라이브러리를 불러오지 않게 하고,
    # 불러오다 실패해도 POST /predict 하나만 실패하고 다른 API는 영향을 받지 않게 하려고
    def load(self) -> None:
        if not self.model_path.exists() or not self.meta_path.exists():
            raise ModelNotReadyError(
                "예측 모델이 아직 없습니다. backend 폴더에서 python -m spokes.titanic.train_predict_model 을 실행하세요."
            )
        import joblib

        self.meta = json.loads(self.meta_path.read_text(encoding="utf-8"))
        self.pipeline = joblib.load(self.model_path)
        print(f"[예측] 모델 불러옴: {self.meta['model_name']} (학습 {self.meta['trained_at']}, sklearn {self.meta['sklearn_version']})")  # 로그

    # 승객 한 명의 생존 여부와 생존 확률(%). 입력 범위(성별·0~100세·1~3등석)는 컨트롤러의 PredictRequest가 이미 검사했다
    def predict(self, sex: str, age: int, pclass: int) -> dict:
        if self.pipeline is None:
            self.load()
        import pandas as pd  # 모델이 열 이름으로 피처를 찾으므로 표(DataFrame)로 넣는다. joblib과 같은 이유로 여기서 불러온다

        # 학습 때와 같은 열 이름·순서 (학습 정보 json의 features = ["Pclass", "Sex", "Age"])
        passenger = pd.DataFrame([{"Pclass": pclass, "Sex": sex, "Age": float(age)}], columns=self.meta["features"])
        survived = int(self.pipeline.predict(passenger)[0]) == 1
        # predict_proba = [사망 확률, 생존 확률]. 열 순서는 classes_ 를 보고 생존(1) 쪽을 고른다
        survived_column = list(self.pipeline.classes_).index(1)
        rate = round(float(self.pipeline.predict_proba(passenger)[0][survived_column]) * 100, 1)
        print(f"[예측] {sex} · {age}세 · {pclass}등석 → {'생존' if survived else '사망'} ({rate}%)")  # 로그
        return {"survived": survived, "survival_rate": rate, "model_name": self.meta["model_name"]}
