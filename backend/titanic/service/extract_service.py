# [추가 12/16] 추출(Extract) = data 폴더의 CSV 파일을 읽어 오는 곳. 학습 서비스(TitanicService.preprocess)가 쓴다
import csv
from pathlib import Path

# backend/titanic/data (이 파일 위치 기준이라 서버를 어느 폴더에서 실행해도 같은 곳을 읽는다)
DATA_DIR = Path(__file__).resolve().parent.parent / "data"


# CSV 한 줄 = 승객 한 명 = {"열 이름": 값} 딕셔너리. 값은 모두 문자열이다 (예: "22", 빈 값은 "")
def read_csv(filename: str) -> list[dict[str, str]]:
    with open(DATA_DIR / filename, newline="", encoding="utf-8") as file:
        return list(csv.DictReader(file))


# 학습 데이터 train.csv (정답 열 Survived가 있다)
def read_train() -> list[dict[str, str]]:
    return read_csv("train.csv")
