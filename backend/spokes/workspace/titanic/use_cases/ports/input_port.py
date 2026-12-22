# [추가 12/22] 타이타닉 입력 포트 모음 = 바깥(라우터·학습 스크립트)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 옛 ports/input의 extract·predict·titanic_use_case.py 세 파일을 하나로 합쳤다. 구현은 use_cases/interactors에 있다
from abc import ABC, abstractmethod
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    # 타입 표시에만 쓴다. 그냥 import하면 서버가 켜질 때(import main) sklearn까지 불러온다
    from ...domain.strategies.learning_strategy import LearningStrategy


# [추가 12/21] 추출 입력 포트 = 바깥(라우터·학습 스크립트)이 "데이터를 읽어 달라"고 부를 때 쓰는 약속(인터페이스)
# 무엇을 할 수 있는지(메서드 이름·입력·출력)만 정하고, 실제로 읽는 코드는 interactors/extract_interactor.py가 맡는다
# 메서드는 app/services/extract_service.py의 함수(read_csv, read_train)를 옮겨 적은 것 (원본 app/services는 12/21 삭제)
# [추가 12/21] 옛 app/services/dashboard_service.py(DashboardService)의 메서드도 옮겨 적었다
#   교수님 저장소(37575ca)도 학습 데이터 읽기·진단·전처리를 ExtractUseCase에 둔다


class ExtractUseCase(ABC):

    # CSV 한 줄 = 승객 한 명 = {"열 이름": 값} 딕셔너리. 값은 모두 문자열이다 (예: "22", 빈 값은 "")
    @abstractmethod
    def read_csv(self, filename: str) -> list[dict[str, str]]:
        ...

    # 학습 데이터 train.csv (정답 열 Survived가 있다)
    @abstractmethod
    def read_train(self) -> list[dict[str, str]]:
        ...

    # ---- 아래는 옛 DashboardService에서 옮겨 적은 것 ----

    # train.csv 승객 891명 리스트 (로그로 개수 출력)
    @abstractmethod
    def extract_train_data(self) -> list[dict[str, str]]:
        ...

    # test.csv 승객 418명 리스트 (Survived 열 없음)
    @abstractmethod
    def extract_test_data(self) -> list[dict[str, str]]:
        ...

    # 학습 데이터의 생존자 수
    @abstractmethod
    def count_survived(self, train_data: list[dict[str, str]]) -> int:
        ...

    # 생존율(%), 소수점 첫째 자리
    @abstractmethod
    def calc_survival_rate(self, survived: int, total: int) -> float:
        ...

    # 대시보드 통계 4칸 [{"key", "value"}]
    @abstractmethod
    def get_stats(self, train_data: list[dict[str, str]], test_data: list[dict[str, str]], survived: int, rate: float) -> list[dict]:
        ...

    # members.csv 사주를 볼 회원 5명 리스트
    @abstractmethod
    def extract_members(self) -> list[dict[str, str]]:
        ...

    # 타이타닉 사주: 회원 한 명이 pclass 등석에 탔다면의 생존 확률 (성별·등급·나이대가 비슷한 탑승자 기준)
    @abstractmethod
    def predict_survival(self, train_data: list[dict[str, str]], member: dict, pclass: int) -> dict:
        ...

    # 피처 엔지니어링 표: 피처마다 데이터 타입·측정 척도·결측치·이상치와 처리 방법 후보
    @abstractmethod
    def diagnose_features(self, train_data: list[dict[str, str]]) -> list[dict]:
        ...

    # 전처리 적용: 고른 규칙을 train.csv 전체에 적용한 결과 표와 요약 (맞지 않는 처리 방법이면 ValueError)
    @abstractmethod
    def preprocess(self, train_data: list[dict[str, str]], rules: dict) -> dict:
        ...

    # 알고리즘 성능 비교: 미리 저장한 접기별 정확도로 평균(%)·표준편차(%p), 평균 높은 순
    @abstractmethod
    def get_model_scores(self) -> list[dict]:
        ...



# [추가 12/21] 예측 입력 포트 = 바깥(라우터)이 "이 승객이 살았을지 예측해 줘"라고 부를 때 쓰는 약속(인터페이스)
# 무엇을 할 수 있는지만 정하고, 실제 예측은 interactors/predict_interactor.py가 맡는다
# 메서드는 app/services/predict_service.py의 PredictService를 옮겨 적은 것 (원본 app/services는 12/21 삭제)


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



# [추가 12/21] 학습 입력 포트 = 바깥(학습 스크립트)이 "전처리 → 모델 선택 → 학습 → 예측 → 제출"을 부를 때 쓰는 약속(인터페이스)
# 무엇을 할 수 있는지만 정하고, 실제 흐름은 interactors/titanic_interactor.py가 맡는다
# 메서드는 app/services/titanic_service.py의 TitanicService 공개 메서드를 옮겨 적은 것 (원본 app/services는 12/21 삭제)


class TitanicUseCase(ABC):

    # 학습·테스트 데이터를 읽어 승객마다 피처로 바꾼다
    @abstractmethod
    def preprocess(self) -> None:
        ...

    # 학습 전략(알고리즘)을 고르거나 바꾼다
    @abstractmethod
    def modeling(self, strategy: "LearningStrategy") -> None:
        ...

    # 전략 하나(또는 고른 전략이 없으면 등록된 전략 전부)를 교차검증해 {전략 이름: 정확도}
    @abstractmethod
    def learning(self, strategy: "LearningStrategy | None" = None) -> dict[str, float]:
        ...

    # 고른 전략으로 학습 데이터 전체를 학습해 테스트 데이터를 예측한다
    @abstractmethod
    def postprocessing(self, strategy: "LearningStrategy | None" = None) -> list[int]:
        ...

    # Kaggle 제출 형식 [{"PassengerId", "Survived"}]. 경로를 주면 CSV로도 저장한다
    @abstractmethod
    def submit(self, output_path: str | Path | None = None) -> list[dict[str, int]]:
        ...

