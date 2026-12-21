# [추가 12/21] 추출 입력 포트 = 바깥(라우터·학습 스크립트)이 "데이터를 읽어 달라"고 부를 때 쓰는 약속(인터페이스)
# 무엇을 할 수 있는지(메서드 이름·입력·출력)만 정하고, 실제로 읽는 코드는 use_cases/extract_interactor.py가 맡는다
# 메서드는 app/services/extract_service.py의 함수(read_csv, read_train)를 옮겨 적은 것 (원본 app/services는 12/21 삭제)
# [추가 12/21] 옛 app/services/dashboard_service.py(DashboardService)의 메서드도 옮겨 적었다
#   교수님 저장소(37575ca)도 학습 데이터 읽기·진단·전처리를 ExtractUseCase에 둔다
from abc import ABC, abstractmethod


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
