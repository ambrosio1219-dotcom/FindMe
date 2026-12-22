# [추가 12/17] 지표 = GET /seoul/indicators. 05 지표 표에 순위를 붙여 응답 모양으로 바꾼다
# [수정 12/22] 입력 포트 IndicatorUseCase의 구현(인터랙터)
import json

from ..ports.input_port import IndicatorUseCase
from ..ports.repository_port import SeoulRepositoryPort
from .indicator_reader import read_indicator_frame


class IndicatorInteractor(IndicatorUseCase):

    def __init__(self, repository: SeoulRepositoryPort):
        self.repository = repository

    # 요청마다 자료를 읽어 계산한다. 데이터 형식이 맞지 않으면 모델의 ValueError가 그대로 올라간다
    def read_indicators(self) -> dict:
        # 모델(pandas)은 요청 때 불러온다. 이 import를 맨 위로 올리면 import main이 pandas를 불러와 무거워진다
        from ...domain.entities import cctv_model, crime_model, population_model
        from ...domain.entities.indicator_model import WEIGHTS

        frame = read_indicator_frame(self.repository).sort_values("need_score", ascending=False, kind="stable")
        frame["rank"] = range(1, len(frame) + 1)
        return {
            "cctv_year": cctv_model.YEAR,
            "crime_year": crime_model.YEAR,
            "population_year": population_model.YEAR,
            "weights": WEIGHTS,
            "districts": json.loads(frame.to_json(orient="records", force_ascii=False)),  # numpy 숫자 → 파이썬 숫자
        }
