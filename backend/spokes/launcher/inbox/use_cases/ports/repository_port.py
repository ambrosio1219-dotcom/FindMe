# [추가 12/22] inbox 저장소 포트 = 유스케이스가 데이터를 읽고 써 달라고 부탁할 때 쓰는 약속(인터페이스)
# 어디서(파일·DB) 어떻게 읽는지는 모른다. 구현은 adapter/outbound/repositories에 있다
from abc import ABC


class RepositoryPort(ABC):

    def __init__(self):
        pass
