# [추가 12/21] 타이타닉 저장소 포트 = 유스케이스(인터랙터)가 바깥에 "데이터를 줘"라고 부탁할 때 쓰는 약속(인터페이스)
# 어디서(CSV 파일·DB) 어떻게 읽는지는 모른다. 실제로 읽는 코드는 adapter/outbound/repositories가 맡는다
# 그래서 나중에 CSV를 DB로 바꿔도 이 약속과 유스케이스 코드는 그대로 둔다
from abc import ABC, abstractmethod


class TitanicRepositoryPort(ABC):

    # 이름(예: "train.csv")에 해당하는 데이터를 줄마다 {"열 이름": 값} 딕셔너리로 돌려준다. 값은 모두 문자열 (빈 값은 "")
    @abstractmethod
    def read_rows(self, filename: str) -> list[dict[str, str]]:
        ...

    # [추가 12/21] 미리 저장해 둔 결과(예: 성능 비교 "model_scores.json")를 딕셔너리로 돌려준다
    @abstractmethod
    def read_json(self, filename: str) -> dict:
        ...
