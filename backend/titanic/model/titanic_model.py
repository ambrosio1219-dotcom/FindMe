# 프렉탈 구조 : 작은 부분이 전체와 비슷한 모양을 반복하는 구조, 이를 자기유사성(self-similarity)라고 함
# 모델 = 보통 "데이터를 담아 두는" 곳. 나중에 train.csv, test.csv에서 읽은 데이터를 여기에 보관하게 된다
# (지금은 비어 있고, 아직 어느 파일에서도 불러 쓰지 않는다)

# [수정 12/10] API 계약: 응답 모양을 Pydantic 모델로 명시 (프론트 titanic-dashboard.tsx의 TS 타입과 필드명 일치)
# 키는 영어 snake_case만 쓰고, 화면 글자(한글 라벨·"생존"/"사망")는 보내지 않는다 → 프론트가 표시
from typing import Literal

from pydantic import BaseModel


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


# class = 데이터와 기능을 한 덩어리로 묶는 "설계도". titanicModel() 로 부르면 실제 객체가 만들어진다
class titanicModel():

    # __init__ = 객체를 만들 때 자동으로 한 번 실행되는 함수 (생성자)
    # self = 만들어진 객체 자기 자신. 나중에 self.train = ... 처럼 객체가 들고 있을 데이터를 여기서 준비한다
    def __init__(self):
        pass  # pass = "아무것도 안 함". 아직 할 일이 없어서 비워 둔 자리 (함수 내용이 비어 있으면 에러가 난다)
