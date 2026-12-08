import csv
from pathlib import Path


class titanicService():

    def __init__(self):
        pass

    def extract_train_data(self):
        # backend/titanic/data/train.csv (서버를 어느 폴더에서 실행해도 이 파일 위치 기준으로 찾음)
        path = Path(__file__).resolve().parent.parent / "data" / "train.csv"
        # 첫 줄(열 이름)은 키로 쓰고, 나머지 줄은 승객 한 명씩 dict로 리스트에 담음
        with open(path, newline="", encoding="utf-8") as file:
            train_data = list(csv.DictReader(file))
        print(f"train.csv 데이터 개수: {len(train_data)}")


if __name__ == "__main__":
    data = titanicService().extract_train_data()