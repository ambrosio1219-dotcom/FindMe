# [추가 12/18] 형평성 검증: 한 자치구에 전체 물량의 15%를 넘게 몰리지 않았는가
# 기준은 교수님 07 Builder 예시 "특정 자치구에 전체 물량의 15%를 초과해 배분하지 마"
from ..entities.allocation_request import AllocationRequest
from ..vos.allocation_check_vo import AllocationCheckVo
from .allocation_handler import AllocationHandler

MAX_SHARE_PERCENT = 15


class FairnessHandler(AllocationHandler):

    def __init__(self):
        super().__init__()

    def check(self, request: AllocationRequest, allocated: dict[str, int]) -> AllocationCheckVo:
        top, count = max(allocated.items(), key=lambda item: item[1])
        return AllocationCheckVo(
            name="fairness",
            passed=count * 100 <= request.total * MAX_SHARE_PERCENT,  # 정수로 비교해 소수점 오차를 피한다
            message=f"가장 많은 구 {top} {count:,}대 · 전체의 {count / request.total:.1%} (기준 {MAX_SHARE_PERCENT}% 이하)",
        )
