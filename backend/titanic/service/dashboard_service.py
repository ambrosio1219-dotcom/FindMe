# 서비스 = 실제 "일"을 하는 곳. 데이터를 읽고, 계산하고, 결과를 만든다 (컨트롤러가 이 파일의 메서드를 부른다)
# [수정 12/16] 대시보드용(통계·사주·예측·피처 진단) 서비스. 예전 titanic_service.py의 titanicService를 옮겨 온 것
#   titanic_service.py에는 학습용 TitanicService(전략 패턴)가 있어서, 대소문자만 다른 이름이 섞이지 않게 파일을 나눴다

# csv = 파이썬에 기본으로 들어 있는 CSV(쉼표로 칸을 나눈 표) 파일 읽기 도구. 따로 설치할 필요 없음
import csv
# [추가 12/16] json = 파이썬 기본 JSON 읽기 도구 (성능 비교 결과 파일 model_scores.json)
import json
# [추가 12/16] Counter = 값마다 몇 번 나왔는지 세는 도구 (전처리의 최빈값 채우기)
from collections import Counter
# Path = 파일·폴더 경로를 다루는 도구. "/" 기호로 경로를 이어 붙일 수 있다
from pathlib import Path
# [추가 12/14] quantiles = 사분위수(Q1·Q2·Q3) 계산 도구 (파이썬 기본 도구, 설치 필요 없음)
# [추가 12/16] fmean = 평균, pstdev = 모집단 표준편차 (성능 비교), median = 중앙값 (전처리)
from statistics import fmean, median, pstdev, quantiles


# [추가 12/14] 피처별 측정 척도 (값이 "무엇을 뜻하는지"는 데이터만 보고 알 수 없어서 사람이 정해 둔다)
#   명목(nominal) = 이름표일 뿐 순서 없음, 서열(ordinal) = 순서만 있음(1등석 > 2등석),
#   비율(ratio) = 0이 "없음"을 뜻하고 몇 배인지 비교 가능(나이, 운임, 가족 수)
MEASUREMENT_SCALES = {
    "PassengerId": "nominal",  # 숫자지만 승객 번호표라서 크기 비교가 의미 없음
    "Pclass": "ordinal",
    "Name": "nominal",
    "Sex": "nominal",
    "Age": "ratio",
    "SibSp": "ratio",
    "Parch": "ratio",
    "Ticket": "nominal",
    "Fare": "ratio",
    "Cabin": "nominal",
    "Embarked": "nominal",
}

# [추가 12/16] "추천 선택"에서 빼는 피처: 값 그대로는 학습에 쓰기 어려운 열
#   승객 번호 = 식별자, 이름·승차권 번호 = 거의 사람마다 다른 문자열(호칭 Title은 학습 서비스가 이름에서 따로 뽑음), 객실 번호 = 77% 결측
NOT_RECOMMENDED = {"PassengerId", "Name", "Ticket", "Cabin"}


# [추가 12/16] IQR 이상치 경계 (진단 표와 전처리가 같이 씀). method="inclusive" = pandas의 quantile()과 같은 계산 방식
def outlier_bounds(numbers):
    q1, _, q3 = quantiles(numbers, n=4, method="inclusive")
    return q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1)


# [추가 12/16] 채운 값·경계값을 CSV 값처럼 글자로: 소수 넷째 자리까지, 끝의 0은 뺌 (28.0 → "28", 64.8125 → "64.8125")
def format_number(number):
    return f"{number:.4f}".rstrip("0").rstrip(".")


# class = 관련된 데이터와 기능(메서드)을 한 덩어리로 묶는 "설계도"
# DashboardService() 처럼 괄호를 붙여 부르면 이 설계도로 실제 "객체"가 만들어진다
class DashboardService():

    # __init__ = 객체를 만들 때 자동으로 한 번 실행되는 함수 (생성자)
    # self = 지금 만들어진 객체 자기 자신. 클래스 안의 함수(메서드)는 첫 번째 자리에 꼭 self를 적는다
    def __init__(self):
        pass  # pass = "아무것도 안 함". 함수 내용이 비어 있으면 에러가 나서 자리만 채워 둔 것

    # 메서드 = 클래스 안에 있는 함수. train.csv를 읽어서 리스트로 만드는 기능
    def extract_train_data(self):
        # backend/titanic/data/train.csv (서버를 어느 폴더에서 실행해도 이 파일 위치 기준으로 찾음)
        # __file__ = 지금 이 파일(dashboard_service.py)의 경로, .resolve() = C:\...부터 시작하는 전체 경로로 바꿈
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

    # [추가 12/14] 메서드 = 피처 엔지니어링 표: train.csv 피처마다 데이터 타입·측정 척도·결측치·이상치를 진단하고,
    #          사람이 정해야 할 처리 방법 후보를 붙인다 (정답 열 Survived는 피처가 아니라서 뺀다)
    def diagnose_features(self, train_data):
        features = []
        for column in MEASUREMENT_SCALES:
            values = [row[column] for row in train_data if row[column].strip()]  # 빈 값을 뺀 값들
            missing_count = len(train_data) - len(values)

            # 데이터 타입: 모든 값이 정수로 바뀌면 integer, 실수로 바뀌면 decimal, 아니면 text
            if all(value.lstrip("-").isdigit() for value in values):
                data_type = "integer"
            else:
                try:
                    numbers = [float(value) for value in values]
                    data_type = "decimal"
                except ValueError:
                    data_type = "text"

            # 이상치(IQR 방식): Q1 - 1.5×IQR 보다 작거나 Q3 + 1.5×IQR 보다 큰 값 (IQR = Q3 - Q1)
            # 실수 열(Age, Fare)만 계산한다. SibSp·Parch는 0이 대부분인 개수라 Parch는 Q1=Q3=0이 되어
            # 0이 아닌 값이 전부 이상치로 잡혀서(213건) 의미가 없다
            outlier_count = low = high = None
            if data_type == "decimal":
                low, high = outlier_bounds(numbers)
                outlier_count = len([number for number in numbers if number < low or number > high])

            # 사람이 고를 처리 방법 후보. 첫 번째(keep = 유지)가 기본값. 숫자 열은 중앙값·평균, 문자 열은 최빈값으로 채울 수 있다
            missing_options = []
            if missing_count:
                fill = ["fill_mode"] if data_type == "text" else ["fill_median", "fill_mean"]
                missing_options = ["keep", *fill, "drop_rows"]
            outlier_options = ["keep", "clip", "drop_rows"] if outlier_count else []

            features.append({
                "column": column,
                "data_type": data_type,
                "measurement_scale": MEASUREMENT_SCALES[column],
                "missing_count": missing_count,
                "missing_rate": round(missing_count / len(train_data) * 100, 2),  # 177 ÷ 891 × 100 → 19.87
                "outlier_count": outlier_count,
                "outlier_low": low,
                "outlier_high": high,
                "missing_options": missing_options,
                "outlier_options": outlier_options,
                "recommended": column not in NOT_RECOMMENDED,
            })
        print(f"[피처 진단] 피처 {len(features)}개")  # 로그
        return features

    # [추가 12/16] 메서드 = 전처리 적용: 02 섹션에서 고른 규칙(제외할 피처, 결측치·이상치 처리, 객실 등급 척도)을
    #          train.csv 전체에 적용한 결과 표와 요약을 만든다. 원본(train_data)은 바꾸지 않고 복사본에 적용한다
    #   순서: ① 결측치 채우기·행 삭제 → ② 이상치 경계값으로 바꾸기·행 삭제 (경계는 진단 표와 같은 원본 값 기준)
    #   제외한 피처에 고른 처리 방법은 쓰지 않는다. 결과는 화면 확인용이고 모델 학습(TitanicService)에는 쓰지 않는다
    #   (전체 데이터로 계산한 중앙값 등을 교차검증에 쓰면 데이터 누수가 된다)
    #   rules = PreprocessRequest를 딕셔너리로 바꾼 것: {"excluded_columns": [...], "pclass_scale": "ordinal",
    #           "missing_choices": [{"column": "Age", "method": "fill_median"}], "outlier_choices": [...]}
    def preprocess(self, train_data, rules):
        excluded_columns = rules["excluded_columns"]
        pclass_scale = rules["pclass_scale"]
        missing_choices = [(choice["column"], choice["method"]) for choice in rules["missing_choices"]]
        outlier_choices = [(choice["column"], choice["method"]) for choice in rules["outlier_choices"]]
        diagnosis = {feature["column"]: feature for feature in self.diagnose_features(train_data)}
        rows = [dict(row) for row in train_data]  # 원본을 건드리지 않게 한 줄씩 복사
        changed = [set() for _ in rows]  # 행마다 값을 바꾼 열
        dropped = set()  # 삭제할 행 번호
        filled_values = []
        filled_count = clipped_count = 0

        for column, method in missing_choices:
            if column in excluded_columns or method == "keep":
                continue
            if method not in diagnosis[column]["missing_options"]:
                raise ValueError(f"{column} 열에는 결측치 처리 방법 {method}을(를) 쓸 수 없습니다.")
            missing = [index for index, row in enumerate(rows) if not row[column].strip()]
            if method == "drop_rows":
                dropped.update(missing)
                continue
            present = [row[column] for row in rows if row[column].strip()]
            if method == "fill_mode":
                value = Counter(present).most_common(1)[0][0]  # 가장 많이 나온 값 (승선 항구는 S)
            else:
                numbers = [float(text) for text in present]
                value = format_number(median(numbers) if method == "fill_median" else fmean(numbers))
            for index in missing:
                rows[index][column] = value
                changed[index].add(column)
            filled_values.append({"column": column, "method": method, "value": value})
            filled_count += len(missing)

        for column, method in outlier_choices:
            if column in excluded_columns or method == "keep":
                continue
            if method not in diagnosis[column]["outlier_options"]:
                raise ValueError(f"{column} 열에는 이상치 처리 방법 {method}을(를) 쓸 수 없습니다.")
            low, high = diagnosis[column]["outlier_low"], diagnosis[column]["outlier_high"]
            for index, row in enumerate(rows):
                if not row[column].strip():
                    continue
                number = float(row[column])
                if low <= number <= high:
                    continue
                if method == "drop_rows":
                    dropped.add(index)
                else:  # clip: 경계 밖 값을 가장 가까운 경계값으로
                    row[column] = format_number(min(max(number, low), high))
                    changed[index].add(column)
                    clipped_count += 1

        # 결과 열 = train.csv 열 순서에서 제외한 피처만 뺀 것 (정답 Survived는 항상 남음)
        columns = [column for column in train_data[0] if column not in excluded_columns]
        result_rows = [
            {
                "passenger_id": int(row["PassengerId"]),
                "values": [row[column] or None for column in columns],  # 빈 칸은 None(결측)
                "changed_columns": sorted(changed[index]),
            }
            for index, row in enumerate(rows)
            if index not in dropped
        ]
        print(f"[전처리] {len(rows)}명 → {len(result_rows)}명, 채운 결측값 {filled_count}건, 경계값으로 바꾼 이상치 {clipped_count}건")  # 로그
        return {
            "before_count": len(rows),
            "after_count": len(result_rows),
            "columns": columns,
            "excluded_columns": [column for column in MEASUREMENT_SCALES if column in excluded_columns],
            "feature_scales": [
                {"column": column, "measurement_scale": pclass_scale if column == "Pclass" else scale}
                for column, scale in MEASUREMENT_SCALES.items()
                if column not in excluded_columns
            ],
            "filled_values": filled_values,
            "filled_count": filled_count,
            "clipped_count": clipped_count,
            "rows": result_rows,
        }

    # [추가 12/16] 메서드 = 알고리즘 성능 비교: evaluate_titanic.py가 미리 저장한 접기별 정확도(model_scores.json)를 읽어
    #          모델마다 평균 정확도(%)와 표준편차(%p)를 내고, 평균이 높은 순으로 돌려준다 (요청마다 학습하지 않는다)
    def get_model_scores(self):
        path = Path(__file__).resolve().parent.parent / "data" / "model_scores.json"
        result = json.loads(path.read_text(encoding="utf-8"))
        scores = [
            {
                "name": score["name"],
                "accuracy": round(fmean(score["fold_scores"]) * 100, 2),  # 0.8260 → 82.6
                # pstdev = 모집단 표준편차(numpy 기본값과 같은 방식). 평균 차이가 이 값보다 작으면 우열을 단정하지 않는다
                "accuracy_std": round(pstdev(score["fold_scores"]) * 100, 2),
            }
            for score in result["scores"]
        ]
        print(f"[성능 비교] 모델 {len(scores)}개 ({result['generated_at']} 결과)")  # 로그
        return sorted(scores, key=lambda score: score["accuracy"], reverse=True)


# 이 파일을 직접 실행했을 때만(python dashboard_service.py) 아래 코드가 돈다
# 다른 파일이 import로 불러올 때(예: 컨트롤러)는 실행되지 않는다
if __name__ == "__main__":
    # DashboardService() 로 객체를 만들고 메서드를 실행. 괄호 ()가 없으면 self가 비어서 에러가 난다
    # 메서드가 train_data를 return 하므로 data에는 승객 891명이 담긴 리스트가 들어간다
    data = DashboardService().extract_train_data()
    # 나머지 통계도 직접 실행할 때 로그로 확인할 수 있게 같이 호출
    DashboardService().extract_test_data()
    survived = DashboardService().count_survived(data)
    DashboardService().calc_survival_rate(survived, len(data))
