# 컨트롤러 = 요청을 받는 "창구". 어떤 주소(URL)로 요청이 오면 어떤 함수를 실행할지 정하고, 실제 일은 서비스에 맡긴다

# Literal = "정해진 값 중 하나만" 허용하는 타입 표시 (예: Literal["male", "female"] → male 또는 female만)
from typing import Literal

# FastAPI에서 APIRouter를 가져온다. APIRouter = 주소들을 모아 두는 "주소록"
# Query = 주소 뒤 ?이름=값 으로 들어오는 입력을 받고 검사하는 도구 (예: /titanic/fortune?pclass=3)
from fastapi import APIRouter, HTTPException, Query

# [수정 12/21] 옛 app/services(DashboardService·PredictService) 대신 유스케이스 인터랙터를 쓴다
#   라우터(바깥, inbound 어댑터)가 인터랙터에 저장소(outbound 어댑터)를 끼워 조립한다
# 상대경로: 점 1개(.) = 이 파일이 있는 폴더(router), 점 6개(......) = titanic 폴더
#   (router → v1 → api → inbound → adapter → titanic)
from .....outbound.repositories.titanic_csv_repository import META_PATH, MODEL_PATH, TitanicCsvRepository
# 통계·사주·비슷한 승객 예측·피처 진단·전처리·성능 비교 (옛 DashboardService)
from ......use_cases.interactors.extract_interactor import ExtractInteractor
# [추가 12/16] 05 생존 예측: 저장된 모델로 예측 (모델 파일은 첫 예측 요청 때 불러온다)
from ......use_cases.ports.input_port import ModelNotReadyError
from ......use_cases.interactors.predict_interactor import PredictInteractor
# [수정 12/10] 응답 모양(Pydantic 모델). response_model=... 로 걸면 이 모양과 다른 응답은 FastAPI가 막는다
# [수정 12/21] domain에서 바로 가져오지 않고 같은 v1 폴더의 schema에서 가져온다 (..은 router → v1)
from ..schema.titanic_schema import (
    FeatureDiagnosis, ModelScore, PredictRequest, PredictResult, PreprocessRequest, PreprocessResult,
    SurvivalPrediction, TitanicStat,
)

# 이 파일 전용 주소록을 하나 만든다. main.py의 app.include_router(...)가 이걸 서버에 등록한다
router = APIRouter()

# [수정 12/21] 인터랙터 객체를 하나씩 만들어 아래에서 계속 같이 쓴다 (이름 service·predict_service는 그대로)
service = ExtractInteractor(TitanicCsvRepository())
predict_service = PredictInteractor(MODEL_PATH, META_PATH)  # [추가 12/16] 만들 때는 모델을 불러오지 않는다 (서버 시작이 느려지지 않게)

# 아래 대문자 이름들은 상수: train.csv, test.csv는 바뀌지 않으므로 요청마다 계산하지 않고
# 서버가 켜질 때(이 파일을 불러올 때) 한 번만 계산해 둔다. 이때 각 값이 터미널에 로그로 한 번씩 출력된다
# 파이썬에는 const 키워드가 없어서, 함수 밖에 대문자 이름으로 적어 "바꾸지 않는 값"이라고 표시한다 (main.py의 CAPITALS와 같은 방식)
TRAIN_DATA = service.extract_train_data()  # train.csv 승객 891명 리스트 → 로그: train.csv 데이터 개수: 891
TEST_DATA = service.extract_test_data()  # test.csv 승객 418명 리스트 → 로그: test.csv 데이터 개수: 418
TRAIN_SURVIVED = service.count_survived(TRAIN_DATA)  # 학습 데이터 생존자 수 → 로그: 학습 데이터 생존자: 342
TRAIN_SURVIVAL_RATE = service.calc_survival_rate(TRAIN_SURVIVED, len(TRAIN_DATA))  # 생존율(%) → 로그: 학습 데이터 생존율: 38.4%
MEMBERS = service.extract_members()  # 사주를 볼 회원 5명 리스트 (members.csv) → 로그: members.csv 회원 수: 5

@router.get("/titanic", response_model=list[TitanicStat]) # @ => 함수나 클래스 바로 위에 붙여서 기능을 추가하거나 설정하는 문법
# ↑ "GET 방식으로 /titanic 주소에 요청이 오면 바로 아래 함수를 실행해라"라는 뜻
#   GET = 데이터를 "달라"고 하는 요청 방식 (브라우저 주소창에 주소를 입력하는 것도 GET)
# async = 기다리는 일(파일, 네트워크)이 있을 때 서버가 그동안 다른 요청도 처리할 수 있게 하는 함수 표시
async def get_titanic():
    # [수정 12/10] 라우터는 서비스 호출과 반환만. 예전엔 여기서 {key, label(한글), value}를 직접 만들었는데
    # 매핑은 서비스(get_stats)로, 한글 라벨은 프론트(titanic-dashboard.tsx의 STAT_LABELS)로 옮겼다
    return service.get_stats(TRAIN_DATA, TEST_DATA, TRAIN_SURVIVED, TRAIN_SURVIVAL_RATE)


# 타이타닉 사주: GET /titanic/fortune?pclass=3 처럼 등급을 골라 요청하면, 회원 5명이 그 등급에 탔을 때의 생존 확률을 돌려준다
@router.get("/titanic/fortune", response_model=list[SurvivalPrediction])  # [수정 12/10] 응답 모양 명시
# pclass = 주소 뒤 ?pclass=값 으로 받는 객실 등급. int = 숫자로 받기
# Query(ge=1, le=3) = 1 이상(ge) 3 이하(le)만 허용. 그 밖의 값(예: 4)이 오면 FastAPI가 알아서 422 에러를 돌려준다
async def get_titanic_fortune(pclass: int = Query(ge=1, le=3)):
    # MEMBERS의 회원을 한 명씩 꺼내(for member in MEMBERS) 서비스로 생존 확률을 계산하고, 그 결과 5개를 리스트로 모아 보낸다
    # 계산할 때마다 회원별 결과가 터미널에 로그로 찍힌다 (예: [사주] js · 3등석: 13.9% ...)
    return [service.predict_survival(TRAIN_DATA, member, pclass) for member in MEMBERS]


# 나의 생존 가능성 예측: GET /titanic/predict?sex=male&age=24&pclass=1 처럼 성별·나이·등급을 보내면
# 그 사람이 타이타닉에 탔을 때의 생존 확률을 돌려준다 (계산은 사주와 같은 predict_survival을 그대로 쓴다)
@router.get("/titanic/predict", response_model=SurvivalPrediction)  # [수정 12/10] 응답 모양 명시
# sex = male 또는 female만 허용, age = 0 이상 100 이하 정수만 허용, pclass = 1~3만 허용
# 그 밖의 값(예: sex=abc, age=200, age=25.5)이 오면 FastAPI가 알아서 422 에러를 돌려준다
async def get_titanic_predict(sex: Literal["male", "female"], age: int = Query(ge=0, le=100), pclass: int = Query(ge=1, le=3)):
    # predict_survival은 회원 한 명을 딕셔너리로 받으므로, 입력값을 회원과 같은 모양으로 만들어 넘긴다 (이름은 "나")
    return service.predict_survival(TRAIN_DATA, {"name": "나", "sex": sex, "age": age}, pclass)


# [추가 12/14] 피처 엔지니어링 표: GET /titanic/features → train.csv 피처 11개의 데이터 타입·측정 척도·결측치·이상치와 처리 방법 후보
@router.get("/titanic/features", response_model=list[FeatureDiagnosis])
async def get_titanic_features():
    return service.diagnose_features(TRAIN_DATA)


# [추가 12/16] 알고리즘 성능 비교: GET /titanic/scores → 모델별 5겹 교차검증 평균 정확도(%)·표준편차(%p), 평균 높은 순
# 미리 저장한 결과 파일(data/model_scores.json)만 읽는다. 다시 계산하려면 backend에서 python -m spokes.workspace.titanic.evaluate_titanic
@router.get("/titanic/scores", response_model=list[ModelScore])
async def get_titanic_scores():
    return service.get_model_scores()


# [추가 12/16] 전처리 적용: POST /titanic/preprocess 에 02 섹션에서 고른 규칙(PreprocessRequest)을 보내면
# train.csv 전체에 적용한 결과 표와 요약(PreprocessResult)을 돌려준다. 서버에 아무것도 저장하지 않는다
# 그 피처에 없는 처리 방법(예: 나이에 최빈값 채우기)을 보내면 서비스가 ValueError를 내고, 여기서 400으로 바꾼다
@router.post("/titanic/preprocess", response_model=PreprocessResult)
async def post_titanic_preprocess(request: PreprocessRequest):
    try:
        return service.preprocess(TRAIN_DATA, request.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

@router.get("/titanic/train")  # [수정 12/10] 응답 모양 명시
async def get_train_passengers():
    return None

@router.get("/titanic/test")  # [수정 12/10] 응답 모양 명시
async def get_test_passengers():
    return None

@router.get("/titanic/survival")  # [수정 12/10] 응답 모양 명시
async def get_survival_passengers():
    return None


# [수정 12/16] 05 생존 예측: POST /predict 에 성별·나이·객실 등급(PredictRequest)을 보내면,
# 미리 학습해 저장한 모델로 생존 여부·생존 확률(PredictResult)을 돌려준다. 예측은 PredictInteractor가 하고, 여기서는 받기·호출·반환만
# 모델 파일이 아직 없으면 서비스가 ModelNotReadyError를 내고, 여기서 503(지금은 처리할 수 없음)으로 바꾼다
@router.post("/predict", response_model=PredictResult)
def predict(request: PredictRequest):
    try:
        return predict_service.predict(request.sex, request.age, request.pclass)
    except ModelNotReadyError as error:
        raise HTTPException(status_code=503, detail=str(error))
