# 서비스 = 실제 "일"을 하는 곳. 데이터를 읽고, 계산하고, 결과를 만든다 (컨트롤러가 이 파일의 메서드를 부른다)

# csv = 파이썬에 기본으로 들어 있는 CSV(쉼표로 칸을 나눈 표) 파일 읽기 도구. 따로 설치할 필요 없음
import csv
# Path = 파일·폴더 경로를 다루는 도구. "/" 기호로 경로를 이어 붙일 수 있다
from pathlib import Path


# class = 관련된 데이터와 기능(메서드)을 한 덩어리로 묶는 "설계도"
# titanicService() 처럼 괄호를 붙여 부르면 이 설계도로 실제 "객체"가 만들어진다
class titanicService():

    # __init__ = 객체를 만들 때 자동으로 한 번 실행되는 함수 (생성자)
    # self = 지금 만들어진 객체 자기 자신. 클래스 안의 함수(메서드)는 첫 번째 자리에 꼭 self를 적는다
    def __init__(self):
        pass  # pass = "아무것도 안 함". 함수 내용이 비어 있으면 에러가 나서 자리만 채워 둔 것

    # 메서드 = 클래스 안에 있는 함수. train.csv를 읽어서 리스트로 만드는 기능
    def extract_train_data(self):
        # backend/titanic/data/train.csv (서버를 어느 폴더에서 실행해도 이 파일 위치 기준으로 찾음)
        # __file__ = 지금 이 파일(titanic_service.py)의 경로, .resolve() = C:\...부터 시작하는 전체 경로로 바꿈
        # .parent = 한 단계 위 폴더: 파일 → .parent(service 폴더) → .parent(titanic 폴더) → data 폴더 → train.csv
        path = Path(__file__).resolve().parent.parent / "data" / "train.csv"
        # 첫 줄(열 이름)은 키로 쓰고, 나머지 줄은 승객 한 명씩 dict로 리스트에 담음
        # with open(...) as file: = 파일을 열고, 아래 들여쓴 부분이 끝나면 파일을 자동으로 닫아 준다
        # newline="" = 줄바꿈 처리를 csv 도구에 맡김 (CSV를 열 때 권장되는 방법)
        # encoding="utf-8" = 파일 글자 형식. 한글 같은 글자가 깨지지 않게 맞춰 준다
        with open(path, newline="", encoding="utf-8") as file:
            # csv.DictReader = 한 줄씩 {"열 이름": 값} 딕셔너리로 읽어 준다
            # list(...) = 읽은 것을 전부 모아 리스트로 만든다 → 승객 891명 = 딕셔너리 891개
            # 예: train_data[0] → {"PassengerId": "1", "Survived": "0", "Pclass": "3", "Name": "Braund, Mr. Owen Harris", ...}
            # 주의: 값은 모두 문자열("22")이다. 계산하려면 int(), float()로 숫자로 바꿔야 한다
            train_data = list(csv.DictReader(file))
        # len(리스트) = 리스트 안에 든 개수
        # f"...{ }..." = 문자열 중간에 { } 안의 값을 끼워 넣는 문법 (f-string)
        # print = 터미널에 출력 (서버로 실행 중이면 백엔드 터미널 창에 보인다)
        print(f"train.csv 데이터 개수: {len(train_data)}")
        # return = 만든 리스트를 이 메서드를 부른 곳(컨트롤러)으로 돌려준다
        return train_data

    # 메서드 = test.csv를 읽어서 리스트로 만드는 기능 (extract_train_data와 같은 방식, 파일 이름만 다름)
    def extract_test_data(self):
        path = Path(__file__).resolve().parent.parent / "data" / "test.csv"
        with open(path, newline="", encoding="utf-8") as file:
            test_data = list(csv.DictReader(file))  # 승객 418명 = 딕셔너리 418개 (test.csv에는 Survived 열이 없다)
        print(f"test.csv 데이터 개수: {len(test_data)}")  # 터미널에 개수 출력 (로그)
        return test_data

    # 메서드 = 학습 데이터(train_data)에서 살아남은 사람 수를 세는 기능
    def count_survived(self, train_data):
        # Survived 열: "1" = 생존, "0" = 사망
        # csv는 값을 문자열로 읽기 때문에 숫자 1이 아니라 문자 "1"과 비교한다
        # [row for row in train_data if 조건] = 조건에 맞는 승객만 골라 새 리스트를 만드는 문법 (리스트 컴프리헨션)
        # 그 리스트의 len() = 생존자 수
        survived = len([row for row in train_data if row["Survived"] == "1"])
        print(f"학습 데이터 생존자: {survived}")  # 터미널에 생존자 수 출력 (로그)
        return survived

    # 메서드 = 생존율(%) 계산. survived = 생존자 수, total = 전체 승객 수
    def calc_survival_rate(self, survived, total):
        # 생존자 ÷ 전체 × 100 = 퍼센트. round(값, 1) = 소수점 첫째 자리까지 반올림 (38.38... → 38.4)
        rate = round(survived / total * 100, 1)
        print(f"학습 데이터 생존율: {rate}%")  # 터미널에 생존율 출력 (로그)
        return rate

    # [수정 12/10] 메서드 = 대시보드 통계 4칸 만들기 (예전엔 컨트롤러가 직접 만들던 매핑을 서비스로 옮김)
    # 키는 영어(key)와 숫자(value)만. "학습 데이터" 같은 한글 라벨은 프론트(STAT_LABELS)가 붙인다
    def get_stats(self, train_data, test_data, survived, rate):
        return [
            {"key": "train_count", "value": len(train_data)},  # train.csv 승객 수 → 891
            {"key": "test_count", "value": len(test_data)},  # test.csv 승객 수 → 418
            {"key": "train_survived", "value": survived},  # 학습 데이터 생존자 수 → 342
            {"key": "train_survival_rate", "value": rate},  # 생존율(%) → 38.4
        ]

    # 메서드 = members.csv(사주를 볼 회원 5명)를 읽어서 리스트로 만드는 기능 (extract_train_data와 같은 방식)
    def extract_members(self):
        path = Path(__file__).resolve().parent.parent / "data" / "members.csv"
        with open(path, newline="", encoding="utf-8") as file:
            members = list(csv.DictReader(file))  # 예: members[0] → {"name": "js", "sex": "male", "age": "24", ...}
        print(f"members.csv 회원 수: {len(members)}")  # 터미널에 회원 수 출력 (로그)
        return members

    # 메서드 = 타이타닉 사주: 회원 한 명(member)이 pclass 등석에 탔다면 살았을지를
    #          "성별·등급·나이대가 비슷한 실제 탑승자들의 생존율"로 계산한다
    def predict_survival(self, train_data, member, pclass):
        age = int(member["age"])  # csv 값은 문자열이라 int()로 숫자로 바꾼다
        # 나이대 정하기: 0~15세 / 16~29세 / 30~49세 / 50세 이상 → 회원 나이가 속한 구간의 시작(low)과 끝(high)
        if age < 16:
            low, high = 0, 16
        elif age < 30:
            low, high = 16, 30
        elif age < 50:
            low, high = 30, 50
        else:
            low, high = 50, 200
        # 1단계: 성별과 등급이 같은 실제 탑승자만 고른다 (train.csv의 Pclass도 문자열이라 str(pclass)와 비교)
        same = [row for row in train_data if row["Sex"] == member["sex"] and row["Pclass"] == str(pclass)]
        # 2단계: 그중 나이대까지 같은 사람만 고른다 (나이가 비어 있는 탑승자는 뺀다)
        similar = [row for row in same if row["Age"] and low <= float(row["Age"]) < high]
        # 비슷한 사람이 5명도 안 되면 확률을 믿기 어려우므로, 나이 조건을 빼고 성별·등급만으로 계산한다
        if len(similar) < 5:
            similar = same
        # 3단계: 비슷한 사람들의 생존율 = 생존자 수 ÷ 비슷한 사람 수 × 100 (소수점 첫째 자리까지 반올림)
        survived = len([row for row in similar if row["Survived"] == "1"])
        rate = round(survived / len(similar) * 100, 1)
        print(f"[사주] {member['name']} · {pclass}등석: {rate}% (비슷한 탑승자 {len(similar)}명 중 {survived}명 생존)")  # 로그
        # 프론트에 보낼 결과: 회원 정보 + 생존 확률 + 판정(50% 이상이면 생존) + 계산 근거(비슷한 사람 수, 그중 생존자 수)
        return {
            "name": member["name"],
            "sex": member["sex"],
            "age": age,
            "survival_rate": rate,
            "survived": rate >= 50,  # [수정 12/10] 한글 "생존"/"사망" 대신 true/false. 화면 글자는 프론트가 정함
            "similar_count": len(similar),
            "similar_survived": survived,
        }


# 이 파일을 직접 실행했을 때만(python titanic_service.py) 아래 코드가 돈다
# 다른 파일이 import로 불러올 때(예: 컨트롤러)는 실행되지 않는다
if __name__ == "__main__":
    # titanicService() 로 객체를 만들고 메서드를 실행. 괄호 ()가 없으면 self가 비어서 에러가 난다
    # 메서드가 train_data를 return 하므로 data에는 승객 891명이 담긴 리스트가 들어간다
    data = titanicService().extract_train_data()
    # 나머지 통계도 직접 실행할 때 로그로 확인할 수 있게 같이 호출
    titanicService().extract_test_data()
    survived = titanicService().count_survived(data)
    titanicService().calc_survival_rate(survived, len(data))
