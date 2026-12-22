# [추가 12/17] 서울 자료 받기 = 피처 업로드 파일이 CCTV·범죄·인구 원본이면 모델이 읽는 모양으로 바꿔 저장한다
# [수정 12/22] 입력 포트 DatasetUseCase의 구현(인터랙터). 변환 규칙은 domain/services/dataset_converter.py, 파일 읽기·쓰기는 출력 포트가 맡는다
# 바꾸기 전에 각 모델의 extract()로 읽어 보아 기준 연도 자료가 있는지 확인하고, 통과할 때만 기존 자료를 바꾼다
from pathlib import Path

from ...domain.services.dataset_converter import LABELS, DatasetError, convert, detect
from ..ports.input_port import DatasetUseCase
from ..ports.repository_port import DatasetRepositoryPort


class DatasetInteractor(DatasetUseCase):

    def __init__(self, repository: DatasetRepositoryPort):
        self.repository = repository

    def save_upload(self, path: Path) -> dict | None:
        try:
            grid = self.repository.read_grid(path)
        except Exception:  # 읽지 못하는 파일은 서울 자료가 아닌 것으로 본다 (미리보기 오류로 따로 안내된다)
            return None
        dataset = detect(grid)
        if dataset is None:
            return None

        try:
            self.stage(dataset, path, grid)
            self.check_with_model(dataset)
            saved_as = self.repository.commit(dataset)  # 확인을 통과했을 때만 기존 자료를 바꾼다
        except (DatasetError, ValueError, KeyError) as error:
            self.repository.discard(dataset)
            raise DatasetError(f"{LABELS[dataset]} 자료로 보이지만 저장하지 않았어요: {error}") from error
        except Exception:
            self.repository.discard(dataset)
            raise
        return {"dataset": dataset, "saved_as": saved_as}

    def stage(self, dataset: str, path: Path, grid: list[list[str]]) -> None:
        if dataset != "cctv":
            self.repository.stage_rows(dataset, *convert(dataset, grid))
            return
        if path.suffix.lower() != ".xlsx":
            raise DatasetError("CCTV는 엑셀(.xlsx) 파일로 올려 주세요")
        self.repository.stage_file(dataset, path)

    def check_with_model(self, dataset: str) -> None:
        # 모델이 실제로 읽는 방식 그대로 읽어 본다: 기준 연도(CCTV·인구 2025, 범죄 2021)와 25개 구가 있어야 통과
        # 모델은 pandas를 써서 업로드 때 불러온다(import main을 가볍게 유지)
        from ...domain.entities.cctv_model import CctvModel
        from ...domain.entities.crime_model import CrimeModel
        from ...domain.entities.population_model import PopulationModel

        model = {"cctv": CctvModel, "crime": CrimeModel, "population": PopulationModel}[dataset]
        model(self.repository.read_staged(dataset)).extract()
