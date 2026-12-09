# 컨트롤러 = 요청을 받는 "창구". 어떤 주소(URL)로 요청이 오면 어떤 함수를 실행할지 정하고, 실제 일은 서비스에 맡긴다

# Literal = "정해진 값 중 하나만" 허용하는 타입 표시 (예: Literal["male", "female"] → male 또는 female만)
from typing import Literal

# FastAPI에서 APIRouter를 가져온다. APIRouter = 주소들을 모아 두는 "주소록"
# Query = 주소 뒤 ?이름=값 으로 들어오는 입력을 받고 검사하는 도구 (예: /titanic/fortune?pclass=3)
from fastapi import APIRouter, Query

# titanic_service.py 파일에서 titanicService 클래스를 가져온다
# 점(.)은 폴더 구분: titanic 폴더 → service 폴더 → titanic_service.py 파일
# (서버를 backend 폴더에서 실행하기 때문에 titanic부터 적는다)
from titanic.service.titanic_service import titanicService

# 이 파일 전용 주소록을 하나 만든다. main.py의 app.include_router(...)가 이걸 서버에 등록한다
router = APIRouter()

# titanicService() 로 서비스 객체를 하나 만들어(괄호 필수) service에 담고, 아래에서 계속 같이 쓴다
service = titanicService()

# 아래 대문자 이름들은 상수: train.csv, test.csv는 바뀌지 않으므로 요청마다 계산하지 않고
# 서버가 켜질 때(이 파일을 불러올 때) 한 번만 계산해 둔다. 이때 각 값이 터미널에 로그로 한 번씩 출력된다
# 파이썬에는 const 키워드가 없어서, 함수 밖에 대문자 이름으로 적어 "바꾸지 않는 값"이라고 표시한다 (main.py의 CAPITALS와 같은 방식)
TRAIN_DATA = service.extract_train_data()  # train.csv 승객 891명 리스트 → 로그: train.csv 데이터 개수: 891
TEST_DATA = service.extract_test_data()  # test.csv 승객 418명 리스트 → 로그: test.csv 데이터 개수: 418
TRAIN_SURVIVED = service.count_survived(TRAIN_DATA)  # 학습 데이터 생존자 수 → 로그: 학습 데이터 생존자: 342
TRAIN_SURVIVAL_RATE = service.calc_survival_rate(TRAIN_SURVIVED, len(TRAIN_DATA))  # 생존율(%) → 로그: 학습 데이터 생존율: 38.4%
MEMBERS = service.extract_members()  # 사주를 볼 회원 5명 리스트 (members.csv) → 로그: members.csv 회원 수: 5

@router.get("/titanic") # @ => 함수나 클래스 바로 위에 붙여서 기능을 추가하거나 설정하는 문법
# ↑ "GET 방식으로 /titanic 주소에 요청이 오면 바로 아래 함수를 실행해라"라는 뜻
#   GET = 데이터를 "달라"고 하는 요청 방식 (브라우저 주소창에 주소를 입력하는 것도 GET)
# async = 기다리는 일(파일, 네트워크)이 있을 때 서버가 그동안 다른 요청도 처리할 수 있게 하는 함수 표시
async def get_titanic():
    # 타이타닉 대시보드 통계 4칸(frontend/Titanic.tsx). 위에서 미리 계산해 둔 상수를 그대로 담아 보낸다
    # return = 함수의 결과를 돌려준다. FastAPI가 이 리스트를 JSON(웹에서 쓰는 데이터 형식)으로 바꿔 프론트에 보낸다
    # 리스트 [ ] 안에 딕셔너리 { } 4개. 딕셔너리 = "키(이름표): 값" 쌍의 묶음
    # key = 어떤 통계인지 구분하는 영어 이름(프로그램용), label = 화면에 보일 칸 제목, value = 그 칸에 보일 숫자
    return [
        {"key": "train_count", "label": "학습 데이터", "value": len(TRAIN_DATA)},  # 1번째 칸: train.csv 승객 수 → 891
        {"key": "test_count", "label": "테스트 데이터", "value": len(TEST_DATA)},  # 2번째 칸: test.csv 승객 수 → 418
        {"key": "train_survived", "label": "학습 데이터 생존자", "value": TRAIN_SURVIVED},  # 3번째 칸: 살아남은 사람 수 → 342
        {"key": "train_survival_rate", "label": "학습 데이터 생존율", "value": TRAIN_SURVIVAL_RATE},  # 4번째 칸: 생존율(%) → 38.4
    ]


# 타이타닉 사주: GET /titanic/fortune?pclass=3 처럼 등급을 골라 요청하면, 회원 5명이 그 등급에 탔을 때의 생존 확률을 돌려준다
@router.get("/titanic/fortune")
# pclass = 주소 뒤 ?pclass=값 으로 받는 객실 등급. int = 숫자로 받기
# Query(ge=1, le=3) = 1 이상(ge) 3 이하(le)만 허용. 그 밖의 값(예: 4)이 오면 FastAPI가 알아서 422 에러를 돌려준다
async def get_titanic_fortune(pclass: int = Query(ge=1, le=3)):
    # MEMBERS의 회원을 한 명씩 꺼내(for member in MEMBERS) 서비스로 생존 확률을 계산하고, 그 결과 5개를 리스트로 모아 보낸다
    # 계산할 때마다 회원별 결과가 터미널에 로그로 찍힌다 (예: [사주] js · 3등석: 13.9% ...)
    return [service.predict_survival(TRAIN_DATA, member, pclass) for member in MEMBERS]


# 나의 생존 가능성 예측: GET /titanic/predict?sex=male&age=24&pclass=1 처럼 성별·나이·등급을 보내면
# 그 사람이 타이타닉에 탔을 때의 생존 확률을 돌려준다 (계산은 사주와 같은 predict_survival을 그대로 쓴다)
@router.get("/titanic/predict")
# sex = male 또는 female만 허용, age = 0 이상 100 이하 정수만 허용, pclass = 1~3만 허용
# 그 밖의 값(예: sex=abc, age=200, age=25.5)이 오면 FastAPI가 알아서 422 에러를 돌려준다
async def get_titanic_predict(sex: Literal["male", "female"], age: int = Query(ge=0, le=100), pclass: int = Query(ge=1, le=3)):
    # predict_survival은 회원 한 명을 딕셔너리로 받으므로, 입력값을 회원과 같은 모양으로 만들어 넘긴다 (이름은 "나")
    return service.predict_survival(TRAIN_DATA, {"name": "나", "sex": sex, "age": age}, pclass)
