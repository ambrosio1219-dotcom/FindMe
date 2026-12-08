from fastapi import APIRouter

from titanic.service.titanic_service import titanicService

router = APIRouter()

@router.get("/titanic") # @ => 함수나 클래스 바로 위에 붙여서 기능을 추가하거나 설정하는 문법
async def get_titanic():
    titanicService().extract_train_data()  # train.csv 데이터 개수를 백엔드 터미널에 출력
    # 타이타닉 대시보드 통계 4칸(frontend/Titanic.tsx). 지금은 값이 모두 0, 나중에 머신러닝 결과로 바꿀 자리
    return [
        {"label": "학습 데이터", "value": 0},
        {"label": "테스트 데이터", "value": 0},
        {"label": "학습 데이터 생존자", "value": 0},
        {"label": "학습 데이터 생존율", "value": 0},
    ]
