# [추가 12/22] inbox 저장소(출력 어댑터) = 저장소 포트의 약속을 파일·DB로 지키는 곳. 위치와 읽는 방법은 여기서만 안다
from ....use_cases.ports.repository_port import RepositoryPort


class InboxRepository(RepositoryPort):

    def __init__(self):
        pass
