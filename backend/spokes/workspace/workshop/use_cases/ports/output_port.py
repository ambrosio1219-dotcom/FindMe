# [추가 12/23] workshop 출력 포트 = 결과를 보여 줄 모양으로 바꾸거나(presenter) 외부 서비스에 부탁할 때(gateway) 쓰는 약속
# 데이터를 읽고 쓰는 약속은 repository_port.py에 따로 둔다
from abc import ABC


class OutputPort(ABC):

    def __init__(self):
        pass
