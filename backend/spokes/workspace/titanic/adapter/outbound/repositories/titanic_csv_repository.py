# [추가 12/21] 타이타닉 CSV 저장소(출력 어댑터) = 출력 포트 TitanicRepositoryPort의 약속을 data 폴더의 파일로 지키는 곳
# 파일 위치(data 폴더)와 읽는 방법(csv·json 모듈)은 여기서만 안다. 몸통은 옛 app/services/extract_service.py의 read_csv를 옮긴 것
import csv
import json
from pathlib import Path

# 점 4개: 점 1개 = repository, 2개 = outbound, 3개 = adapter, 4개 = titanic → 거기서 use_cases → ports → repository_port.py
from ....use_cases.ports.repository_port import TitanicRepositoryPort

# backend/spokes/workspace/titanic/data (이 파일 위치 기준이라 서버를 어느 폴더에서 실행해도 같은 곳을 읽는다)
# parents[0] = repository, [1] = outbound, [2] = adapter, [3] = titanic
DATA_DIR = Path(__file__).resolve().parents[3] / "data"
# [추가 12/21] 05 생존 예측 모델 파일 (옛 predict_service.py에 있던 경로). 라우터가 PredictInteractor를 만들 때,
#   학습 스크립트(train_predict_model.py)가 저장할 때 쓴다
MODEL_PATH = DATA_DIR / "predict_model.joblib"  # 학습한 파이프라인(전처리 + 모델) 통째로
META_PATH = DATA_DIR / "predict_model.json"  # 학습 정보: 피처 순서, 교차검증 점수, 기준선, 하이퍼파라미터, 라이브러리 버전


class TitanicCsvRepository(TitanicRepositoryPort):

    def __init__(self, data_dir: Path = DATA_DIR):
        self.data_dir = data_dir  # 시험할 때 다른 폴더를 넘길 수 있게 받아 둔다

    # CSV 한 줄 = 승객 한 명 = {"열 이름": 값} 딕셔너리
    def read_rows(self, filename: str) -> list[dict[str, str]]:
        with open(self.data_dir / filename, newline="", encoding="utf-8") as file:
            return list(csv.DictReader(file))

    # [추가 12/21] JSON 파일 하나를 딕셔너리로 (옛 dashboard_service.py의 get_model_scores가 직접 읽던 부분)
    def read_json(self, filename: str) -> dict:
        return json.loads((self.data_dir / filename).read_text(encoding="utf-8"))
