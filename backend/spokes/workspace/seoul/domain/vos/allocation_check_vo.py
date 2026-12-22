# [추가 12/22] 배분안 검사 결과 하나 (총량·지역별 제약·형평성). 만든 뒤에는 바뀌지 않는 값 객체
from dataclasses import dataclass


@dataclass(frozen=True)
class AllocationCheckVo:
    name: str  # budget · constraint · fairness (한글 이름은 프론트가 붙인다)
    passed: bool
    message: str  # 화면에 보여 줄 검증 내용
