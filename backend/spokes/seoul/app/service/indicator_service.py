# [추가 12/17] 지표 서비스 = GET /seoul/indicators. IndicatorModel이 만든 DataFrame을 API 응답(IndicatorResult)으로 바꾸고 순위를 붙인다
import json

from spokes.seoul.domain.model.indicator_response_model import DistrictIndicator, IndicatorResult


class IndicatorService:
    def __init__(self):
        pass

    # 요청마다 data 폴더의 파일을 읽어 계산한다. 데이터 형식이 맞지 않으면 모델의 ValueError가 그대로 올라간다
    def read_indicators(self) -> IndicatorResult:
        # 모델(pandas)은 요청 때 불러온다: import main이 pandas를 불러오지 않게 (타이타닉 /predict와 같은 방식)
        from spokes.seoul.domain.model import cctv_model, crime_model, population_model
        from spokes.seoul.domain.model.indicator_model import WEIGHTS, IndicatorModel

        frame = IndicatorModel().extract().sort_values("need_score", ascending=False, kind="stable")
        frame["rank"] = range(1, len(frame) + 1)
        rows = json.loads(frame.to_json(orient="records", force_ascii=False))  # numpy 숫자 → 파이썬 숫자

        return IndicatorResult(
            cctv_year=cctv_model.YEAR,
            crime_year=crime_model.YEAR,
            population_year=population_model.YEAR,
            weights=WEIGHTS,
            districts=[DistrictIndicator(**row) for row in rows],
        )
