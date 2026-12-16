# [추가 12/16] 05 생존 예측 = 화면에서 입력한 성별·나이·객실 등급을 받아, 미리 학습해 저장한 모델로 생존 여부와 생존 확률을 낸다
# 모델 파일은 backend 폴더에서 python -m titanic.train_predict_model 로 만든다 (학습·저장은 그 스크립트가 함)
# 여기서는 요청 중에 학습하지 않고, 저장된 파일(data/predict_model.joblib)을 처음 한 번만 불러와 계속 다시 쓴다
import json
from pathlib import Path

from .extract_service import DATA_DIR

MODEL_PATH = DATA_DIR / "predict_model.joblib"  # 학습한 파이프라인(전처리 + 모델) 통째로
META_PATH = DATA_DIR / "predict_model.json"  # 학습 정보: 피처 순서, 교차검증 점수, 기준선, 하이퍼파라미터, 라이브러리 버전


# 저장된 모델 파일이 없을 때 내는 예외. 컨트롤러가 503으로 바꾼다
class ModelNotReadyError(Exception):
    pass


class PredictService:
    def __init__(self, model_path: Path = MODEL_PATH, meta_path: Path = META_PATH):
        self.model_path = model_path
        self.meta_path = meta_path
        self.pipeline = None  # 첫 예측 때 불러온 모델
        self.meta: dict = {}

    # 저장된 모델과 학습 정보를 불러온다
    # joblib(→ 모델을 풀면서 sklearn까지)은 여기서 불러온다: 서버가 켜질 때(import main) 학습 라이브러리를 불러오지 않게 하고,
    # 불러오다 실패해도 POST /predict 하나만 실패하고 다른 API는 영향을 받지 않게 하려고
    def load(self) -> None:
        if not self.model_path.exists() or not self.meta_path.exists():
            raise ModelNotReadyError(
                "예측 모델이 아직 없습니다. backend 폴더에서 python -m titanic.train_predict_model 을 실행하세요."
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
