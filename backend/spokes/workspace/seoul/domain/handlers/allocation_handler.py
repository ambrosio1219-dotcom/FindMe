# [추가 12/18] 배분안 검증기 (Chain of Responsibility, 교수님 07 "배분 조건의 단계별 검증")
# set_next로 이어 두면 handle 하나로 총량 → 지역별 제약 → 형평성 순서로 검사한다
# 하나가 실패해도 멈추지 않고 모든 검사 결과를 모아 화면에 보여 준다
from abc import ABC, abstractmethod

from ..entities.allocation_request import AllocationRequest
from ..vos.allocation_check_vo import AllocationCheckVo


class AllocationHandler(ABC):

    def __init__(self):
        self._next: AllocationHandler | None = None

    def set_next(self, handler: "AllocationHandler") -> "AllocationHandler":
        self._next = handler
        return handler

    def handle(self, request: AllocationRequest, allocated: dict[str, int]) -> list[AllocationCheckVo]:
        checks = [self.check(request, allocated)]
        if self._next is not None:
            checks += self._next.handle(request, allocated)
        return checks

    @abstractmethod
    def check(self, request: AllocationRequest, allocated: dict[str, int]) -> AllocationCheckVo:
        ...
