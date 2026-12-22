# [추가 12/22] 05 지표 표 만들기 = 저장소에서 원본 표 3개를 받아 도메인 모델(04 병합 → 05 지표)에 넘긴다
# 지표 조회(IndicatorInteractor)와 배분(AllocationInteractor)이 같이 쓴다
from typing import TYPE_CHECKING

from ..ports.repository_port import SeoulRepositoryPort

if TYPE_CHECKING:
    import pandas as pd


# 모델(pandas)은 요청 때 불러온다: import main이 pandas를 불러오지 않게 (타이타닉 /predict와 같은 방식)
def read_indicator_frame(repository: SeoulRepositoryPort) -> "pd.DataFrame":
    from ...domain.entities.cctv_model import CctvModel
    from ...domain.entities.crime_model import CrimeModel
    from ...domain.entities.district_model import DistrictModel
    from ...domain.entities.indicator_model import IndicatorModel
    from ...domain.entities.population_model import PopulationModel

    district_model = DistrictModel(
        CctvModel(repository.read_table("cctv")),
        CrimeModel(repository.read_table("crime")),
        PopulationModel(repository.read_table("population")),
    )
    return IndicatorModel(district_model).extract()
