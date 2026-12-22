# [추가 12/18] 지역별 제약 검증: 25개 구가 빠짐없이 자치구별 최소~최대 대수 안에 있는가
from ..entities.allocation_request import AllocationRequest
from ..vos.allocation_check_vo import AllocationCheckVo
from .allocation_handler import AllocationHandler


class ConstraintHandler(AllocationHandler):

    def __init__(self):
        super().__init__()

    def check(self, request: AllocationRequest, allocated: dict[str, int]) -> AllocationCheckVo:
        names = [district.district for district in request.districts]
        outside = [
            name for name in names
            if name not in allocated or not request.minimum <= allocated[name] <= request.maximum
        ]
        unknown = sorted(set(allocated) - set(names))
        if not outside and not unknown:
            return AllocationCheckVo(
                name="constraint",
                passed=True,
                message=f"{len(names)}개 구 모두 {request.minimum:,}~{request.maximum:,}대",
            )
        return AllocationCheckVo(
            name="constraint",
            passed=False,
            message=f"범위를 벗어나거나 빠진 구: {', '.join(outside + unknown)}",
        )
