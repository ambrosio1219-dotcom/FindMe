# [추가 12/22] auth 입력 포트 = 바깥(라우터·에이전트)이 유스케이스를 부를 때 쓰는 약속(인터페이스)
# 구현은 use_cases/interactors에 있다. 메서드는 @abstractmethod로 추가한다
from abc import ABC


class InputPort(ABC):

    def __init__(self):
        pass
