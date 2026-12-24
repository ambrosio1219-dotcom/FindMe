# [추가 12/23] 횟수 제한 = 정해진 시간 안에 몇 번까지 받을지 센다 (로그인·문의 메일·서울 배분 계산이 같이 쓴다)
# 이 서버의 메모리에만 세어서 서버가 새로 켜지면 0부터 다시 센다
from time import time

from fastapi import HTTPException


class RateLimit:

    def __init__(self, limit: int, seconds: int, message: str):
        self.limit = limit
        self.seconds = seconds
        self.message = message  # 한도를 넘었을 때 화면에 그대로 보여 줄 문구
        self.used: dict[str, tuple[float, int]] = {}  # 대상 → (0부터 다시 셀 시각, 지금까지 쓴 횟수)
        self.clean_at = 0.0

    # 한 번 썼다고 센다. 이미 한도만큼 썼으면 429. key = 따로 셀 대상(예: 이메일), 비우면 모두 합쳐 센다
    # 결과를 기다리기 전에 먼저 세어야 한꺼번에 여러 번 보내도 한도를 넘지 못한다
    def use(self, key: str = "") -> None:
        now = time()
        if now >= self.clean_at:  # 시간이 지난 대상은 가끔 지워서 계속 쌓이지 않게 한다
            self.used = {name: entry for name, entry in self.used.items() if now < entry[0]}
            self.clean_at = now + self.seconds
        reset_at, count = self.used.get(key, (0.0, 0))
        if now >= reset_at:  # 처음이거나 정해진 시간이 지났으면 0부터 센다
            reset_at, count = now + self.seconds, 0
        if count >= self.limit:
            raise HTTPException(429, self.message)
        self.used[key] = (reset_at, count + 1)

    # 성공했으면(예: 로그인) 그 대상은 0부터 다시 센다
    def clear(self, key: str) -> None:
        self.used.pop(key, None)
