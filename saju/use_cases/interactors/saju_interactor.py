# [추가 12/22] saju 인터랙터 = 입력 포트의 약속을 실제로 하는 곳. 일의 순서만 정하고 규칙은 domain에 맡긴다
# 저장소는 만드는 쪽(라우터)이 끼워 준다. adapter를 import하지 않는다
from use_cases.ports.input_port import InputPort
from use_cases.ports.repository_port import RepositoryPort


class SajuInteractor(InputPort):

    def __init__(self, repository: RepositoryPort):
        self.repository = repository
