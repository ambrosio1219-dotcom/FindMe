# [추가 12/16] 성능 비교 결과 파일 만들기: 등록된 전략마다 5겹 교차검증을 돌려 data/model_scores.json에 저장한다
# GET /titanic/scores는 이 파일을 읽기만 한다 (운영 서버는 요청 중에 학습하지 않고, 학습 코드(sklearn)도 불러오지 않는다)
# 실행: backend 폴더에서 python -m spokes.workspace.titanic.evaluate_titanic
# 전략·피처·전처리를 바꿨으면 다시 실행하고, 바뀐 json을 같이 커밋한다
import json
from datetime import date

import sklearn

# [수정 12/21] 옛 app/services 대신 인터랙터 + CSV 저장소 (데이터 폴더 경로도 저장소 파일에 있다)
from spokes.workspace.titanic.adapter.outbound.repositories.titanic_csv_repository import DATA_DIR, TitanicCsvRepository
from spokes.workspace.titanic.use_cases.interactors.titanic_interactor import TitanicInteractor


def main() -> None:
    service = TitanicInteractor(TitanicCsvRepository())
    service.preprocess()
    result = {
        "generated_at": date.today().isoformat(),
        "scoring": "accuracy",
        "features": TitanicInteractor.FEATURE_COLUMNS,
        "sklearn_version": sklearn.__version__,
        "scores": [
            {"name": strategy.name, "fold_scores": strategy.cross_validate(service.train, service.label)}
            for strategy in service.strategies
        ],
    }
    path = DATA_DIR / "model_scores.json"
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"저장: {path}")


if __name__ == "__main__":
    main()
