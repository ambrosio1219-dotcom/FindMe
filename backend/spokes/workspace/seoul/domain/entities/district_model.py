# [추가 12/17] 자치구 모델 = 04 병합. CCTV·범죄·인구 모델의 결과를 구 이름으로 합쳐 자치구당 한 줄로 만든다
# [수정 12/17] 교수님 방식(사용자 결정): extract()가 pandas DataFrame(district, cctv_count, crime_count, arrest_count, population)을 돌려준다
# 기준 연도가 섞여 있다: CCTV·인구는 2025년, 범죄는 2021년 (사용자 결정 12/17)
import pandas as pd

from .cctv_model import CctvModel
from .crime_model import CrimeModel
from .population_model import PopulationModel


class DistrictModel:
    def __init__(self, cctv_model: CctvModel, crime_model: CrimeModel, population_model: PopulationModel):
        self.cctv_model = cctv_model
        self.crime_model = crime_model
        self.population_model = population_model

    # 순서에 기대지 않고 구 이름으로 맞춘다. 세 결과의 구 이름이 하나라도 다르면 값을 지어내지 않고 ValueError로 멈춘다
    def extract(self) -> pd.DataFrame:
        cctv = self.cctv_model.extract()
        crime = self.crime_model.extract()
        population = self.population_model.extract()

        names = {"cctv": set(cctv["district"]), "crime": set(crime["district"]), "population": set(population["district"])}
        all_names = set.union(*names.values())
        if any(found != all_names for found in names.values()):
            missing = {source: sorted(all_names - found) for source, found in names.items()}
            raise ValueError(f"세 자료의 자치구가 서로 다릅니다. 자료별로 없는 구: {missing}")

        # inner 병합은 왼쪽(CCTV 파일, 종로구 → 강동구) 순서를 유지한다. 구 이름이 한 번씩만 나오는지도 validate로 확인한다
        frame = cctv.merge(crime, on="district", validate="one_to_one")
        return frame.merge(population, on="district", validate="one_to_one")
