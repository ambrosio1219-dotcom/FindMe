# [추가 12/16] 05 생존 예측 테스트: 모델 학습(train_predict_model) → 저장된 모델로 예측(PredictInteractor) → POST /predict
# 실행: backend 폴더에서 python -m pytest spokes/workspace/titanic/test_predict.py -v
import json

import pytest
from fastapi.testclient import TestClient

import main
from spokes.workspace.titanic.adapter.inbound.api.v1.router import titanic_router
# [수정 12/21] 옛 PredictService 대신 예측 인터랙터 (예외는 입력 포트, 모델 경로는 CSV 저장소 파일에 있다)
from spokes.workspace.titanic.adapter.outbound.repositories.titanic_csv_repository import META_PATH, MODEL_PATH
from spokes.workspace.titanic.use_cases.ports.input_port import ModelNotReadyError
from spokes.workspace.titanic.use_cases.interactors.predict_interactor import PredictInteractor
from spokes.workspace.titanic.train_predict_model import MAX_OVERFIT_GAP, train_model


# 저장된 모델은 테스트 전체에서 한 번만 불러온다
@pytest.fixture(scope="module")
def service():
    return PredictInteractor(MODEL_PATH, META_PATH)


class TestPredict:

    # 학습: 다시 학습해도 저장된 모델과 같은 전략·피처가 골라져야 한다
    # (전략·전처리를 바꾸고 python -m spokes.workspace.titanic.train_predict_model 을 다시 안 돌렸으면 여기서 실패한다)
    def test_saved_model_matches_training(self):
        _, meta = train_model()
        saved = json.loads(META_PATH.read_text(encoding="utf-8"))
        assert (meta["model_name"], meta["features"]) == (saved["model_name"], saved["features"])
        best = next(item for item in meta["scores"] if item["name"] == meta["model_name"])
        assert meta["baseline"]["accuracy_mean"] < best["accuracy_mean"] <= 1  # 기준선(전부 사망)보다 높아야 학습한 것
        assert best["overfit_gap"] <= MAX_OVERFIT_GAP and best["has_predict_proba"]

    # 예측 결과 모양: 판정은 true/false, 확률은 0~100, 모델 이름은 학습 정보와 같음
    def test_predict_result(self, service):
        result = service.predict("female", 30, 1)
        assert set(result) == {"survived", "survival_rate", "model_name"}
        assert isinstance(result["survived"], bool)
        assert 0 <= result["survival_rate"] <= 100
        assert result["model_name"] == service.meta["model_name"]

    # 데이터와 맞는 방향: 1등석 여성(실제 생존율 97%)은 생존, 3등석 남성(14%)은 사망으로 판정
    def test_predict_follows_data(self, service):
        woman = service.predict("female", 30, 1)
        man = service.predict("male", 30, 3)
        assert woman["survived"] and not man["survived"]
        assert woman["survival_rate"] > man["survival_rate"]

    # 과적합된 모델이 저장되면 나이 1세 차이에도 확률이 수십 %씩 출렁인다 → 이웃한 나이끼리 10%p 넘게 차이 나면 실패
    def test_predict_smooth_over_age(self, service):
        for sex in ("male", "female"):
            for pclass in (1, 2, 3):
                rates = [service.predict(sex, age, pclass)["survival_rate"] for age in range(0, 101)]
                jumps = [abs(after - before) for before, after in zip(rates, rates[1:])]
                assert max(jumps) <= 10, (sex, pclass, max(jumps))

    # 모델 파일이 없으면 명확한 예외
    def test_missing_model(self, tmp_path):
        missing = PredictInteractor(tmp_path / "none.joblib", tmp_path / "none.json")
        with pytest.raises(ModelNotReadyError):
            missing.predict("male", 30, 1)


class TestPredictApi:

    @pytest.fixture
    def client(self):
        return TestClient(main.app)

    def test_ok(self, client):
        response = client.post("/predict", json={"sex": "female", "age": 8, "pclass": 3})
        assert response.status_code == 200
        assert set(response.json()) == {"survived", "survival_rate", "model_name"}

    # 잘못된 입력은 FastAPI가 422로 막는다 (성별 오타, 나이 범위·소수, 등급 범위, 빠진 값)
    @pytest.mark.parametrize("body", [
        {"sex": "abc", "age": 30, "pclass": 1},
        {"sex": "male", "age": 101, "pclass": 1},
        {"sex": "male", "age": -1, "pclass": 1},
        {"sex": "male", "age": 25.5, "pclass": 1},
        {"sex": "male", "age": 30, "pclass": 0},
        {"sex": "male", "age": 30},
    ])
    def test_invalid_input(self, client, body):
        assert client.post("/predict", json=body).status_code == 422

    # 모델 파일이 없으면 503과 안내 문구
    def test_missing_model(self, client, tmp_path, monkeypatch):
        monkeypatch.setattr(titanic_router, "predict_service", PredictInteractor(tmp_path / "x.joblib", tmp_path / "x.json"))
        response = client.post("/predict", json={"sex": "male", "age": 30, "pclass": 1})
        assert response.status_code == 503
        assert "train_predict_model" in response.json()["detail"]
