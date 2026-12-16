# 프렉탈 구조 : 작은 부분이 전체와 비슷한 모양을 반복하는 구조, 이를 자기유사성(self-similarity)라고 함
# 모델 = 보통 "데이터를 담아 두는" 곳. 나중에 train.csv, test.csv에서 읽은 데이터를 여기에 보관하게 된다
# (지금은 비어 있고, 아직 어느 파일에서도 불러 쓰지 않는다)

# [수정 12/10] API 계약: 응답 모양을 Pydantic 모델로 명시 (프론트 titanic-dashboard.tsx의 TS 타입과 필드명 일치)
# 키는 영어 snake_case만 쓰고, 화면 글자(한글 라벨·"생존"/"사망")는 보내지 않는다 → 프론트가 표시
from typing import Literal

from pydantic import BaseModel, Field


# GET /titanic 통계 한 칸. key = 어떤 통계인지(영어), value = 숫자
class TitanicStat(BaseModel):
    key: Literal["train_count", "test_count", "train_survived", "train_survival_rate"]
    value: int | float


# GET /titanic/fortune, /titanic/predict 결과 한 명
class SurvivalPrediction(BaseModel):
    name: str
    sex: Literal["male", "female"]
    age: int
    survival_rate: float
    survived: bool  # [수정 12/10] 예전 "result": "생존"/"사망"(한글 값) → true/false
    similar_count: int
    similar_survived: int


# [추가 12/14] GET /titanic/features 피처 하나의 진단 결과 (프론트 feature-table.tsx의 TS 타입과 필드명 일치)
# column = train.csv 원래 열 이름(정답 Survived는 피처가 아니라 빠짐). 한글 이름·한글 라벨은 프론트가 붙인다
FeatureColumn = Literal["PassengerId", "Pclass", "Name", "Sex", "Age", "SibSp", "Parch", "Ticket", "Fare", "Cabin", "Embarked"]
# 결측치 처리 방법: 유지 / 중앙값·평균·최빈값으로 채우기 / 빈 값이 있는 행 삭제
MissingHandling = Literal["keep", "fill_median", "fill_mean", "fill_mode", "drop_rows"]
# 이상치 처리 방법: 유지 / 경계값으로 바꾸기 / 이상치가 있는 행 삭제
OutlierHandling = Literal["keep", "clip", "drop_rows"]


class FeatureDiagnosis(BaseModel):
    column: FeatureColumn
    data_type: Literal["integer", "decimal", "text"]  # 정수 / 실수 / 문자
    measurement_scale: Literal["nominal", "ordinal", "interval", "ratio"]  # 측정 척도: 명목 / 서열 / 등간 / 비율
    missing_count: int
    missing_rate: float  # 결측 비율(%)
    outlier_count: int | None  # IQR 이상치 수. 실수 열(Age, Fare)만 계산하고 나머지는 None
    # [추가 12/16] 이상치 경계: outlier_low 미만 또는 outlier_high 초과가 이상치. 이상치를 계산하지 않는 열은 None
    outlier_low: float | None
    outlier_high: float | None
    missing_options: list[MissingHandling]  # 사람이 고를 결측치 처리 방법. 결측이 없으면 빈 리스트
    outlier_options: list[OutlierHandling]  # 사람이 고를 이상치 처리 방법. 이상치가 없으면 빈 리스트
    recommended: bool  # [추가 12/16] "추천 선택"에 들어가는 피처인지 (식별자·사람마다 다른 문자열·결측이 대부분인 열은 False)


# [추가 12/16] POST /titanic/preprocess 요청: 02 섹션에서 고른 규칙 (프론트 feature-table.tsx의 PreprocessRequest와 필드명 일치)
class MissingChoice(BaseModel):
    column: FeatureColumn
    method: MissingHandling


class OutlierChoice(BaseModel):
    column: FeatureColumn
    method: OutlierHandling


class PreprocessRequest(BaseModel):
    excluded_columns: list[FeatureColumn] = []  # 체크를 끈 피처 (정답 열 Survived는 뺄 수 없음)
    pclass_scale: Literal["ordinal", "nominal"] = "ordinal"  # 객실 등급을 서열(순서 반영)로 볼지 명목(그룹만 구분)으로 볼지
    missing_choices: list[MissingChoice] = []  # 피처별 결측치 처리 방법 (없거나 keep이면 그대로)
    outlier_choices: list[OutlierChoice] = []  # 피처별 이상치 처리 방법 (없거나 keep이면 그대로)


# [추가 12/16] POST /titanic/preprocess 응답 (프론트 preprocess-result.tsx의 TS 타입과 필드명 일치)
MeasurementScale = Literal["nominal", "ordinal", "interval", "ratio"]
# 결과 표의 열: train.csv 열 이름(정답 Survived 포함). 한글 이름은 프론트가 붙인다
ResultColumn = Literal["PassengerId", "Survived", "Pclass", "Name", "Sex", "Age", "SibSp", "Parch", "Ticket", "Fare", "Cabin", "Embarked"]


class FeatureScale(BaseModel):
    column: FeatureColumn
    measurement_scale: MeasurementScale  # 전처리에 적용한 측정 척도 (객실 등급은 pclass_scale을 따름)


class FilledValue(BaseModel):
    column: FeatureColumn
    method: Literal["fill_median", "fill_mean", "fill_mode"]
    value: str  # 빈 칸에 채운 값 (예: 나이 중앙값 "28")


class PreprocessedRow(BaseModel):
    passenger_id: int  # 행 구분용 승객 번호 (승객 번호 열을 제외해도 들어 있음)
    values: list[str | None]  # columns와 같은 순서의 값. 결측은 None
    changed_columns: list[FeatureColumn]  # 채우거나 경계값으로 바꾼 열


class PreprocessResult(BaseModel):
    before_count: int  # 처리 전 행 수 (train.csv 891명)
    after_count: int  # 처리 후 행 수 (행 삭제를 고르면 줄어듦)
    columns: list[ResultColumn]  # 결과 표의 열 (제외한 피처는 빠짐)
    excluded_columns: list[FeatureColumn]
    feature_scales: list[FeatureScale]  # 남은 피처의 측정 척도
    filled_values: list[FilledValue]  # 열마다 채운 값
    filled_count: int  # 채운 결측 칸 수
    clipped_count: int  # 경계값으로 바꾼 이상치 칸 수
    rows: list[PreprocessedRow]


# [추가 12/16] GET /titanic/scores 모델 하나의 교차검증 결과 (프론트 titanic-dashboard.tsx의 ModelScore 타입과 필드명 일치)
class ModelScore(BaseModel):
    name: str  # 학습 전략 이름 (예: SVM, RandomForest)
    accuracy: float  # 5겹 교차검증 평균 정확도(%)
    accuracy_std: float  # 접기별 정확도의 표준편차(%p)


# [추가 12/16] 05 생존 예측 POST /predict 요청 본문 (프론트 titanic-dashboard.tsx의 predict()가 보내는 값과 필드명 일치)
# 범위를 벗어난 값(예: sex=abc, age=200, age=25.5, pclass=4)이 오면 FastAPI가 알아서 422 에러를 돌려준다
class PredictRequest(BaseModel):
    sex: Literal["male", "female"]
    age: int = Field(ge=0, le=100)
    pclass: int = Field(ge=1, le=3)


# [추가 12/16] POST /predict 응답 (프론트 titanic-dashboard.tsx의 Prediction 타입과 필드명 일치)
class PredictResult(BaseModel):
    survived: bool  # 학습된 모델의 판정 (true = 생존). 화면 글자 "생존"/"사망"은 프론트가 정함
    survival_rate: float  # 모델이 낸 생존 확률(%)
    model_name: str  # 예측에 쓴 학습 전략 이름 (예: RandomForest)


# class = 데이터와 기능을 한 덩어리로 묶는 "설계도". titanicModel() 로 부르면 실제 객체가 만들어진다
class titanicModel():

    # __init__ = 객체를 만들 때 자동으로 한 번 실행되는 함수 (생성자)
    # self = 만들어진 객체 자기 자신. 나중에 self.train = ... 처럼 객체가 들고 있을 데이터를 여기서 준비한다
    def __init__(self):
        pass  # pass = "아무것도 안 함". 아직 할 일이 없어서 비워 둔 자리 (함수 내용이 비어 있으면 에러가 난다)
