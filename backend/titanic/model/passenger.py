# 승객 한 명 = train.csv / test.csv의 한 줄. 각 열을 property(객체의 속성)로 가진다
# 이름은 snake_case로 쓰고, 기존 API·members.csv와 같은 이름을 쓴다 (sex, pclass, sibsp, parch)
# CSV 열 이름(PassengerId, Sex …)을 이 이름으로 바꾸는 매핑은 service 계층에서 한다
class Passenger:

    def __init__(
        self,
        passenger_id: int,
        survived: int | None,  # test.csv에는 Survived 열이 없어서 None
        pclass: int,
        name: str,
        sex: str,  # male / female
        age: float | None,  # 빈 값 있음 (train 177개, test 86개)
        sibsp: int,
        parch: int,
        ticket: str,
        fare: float | None,  # test.csv에 빈 값 1개
        cabin: str | None,  # 대부분 빈 값
        embarked: str | None,  # train.csv에 빈 값 2개
    ):
        self.passenger_id = passenger_id
        self.survived = survived
        self.pclass = pclass
        self.name = name
        self.sex = sex
        self.age = age
        self.sibsp = sibsp
        self.parch = parch
        self.ticket = ticket
        self.fare = fare
        self.cabin = cabin
        self.embarked = embarked

    # 성별을 숫자로 인코딩한다: male → 1, female → 2 (머신러닝 모델은 글자 대신 숫자를 입력으로 받음)
    # CSV의 성별 값은 male·female 두 가지뿐이라, 다른 값이 들어오면 KeyError가 난다
    def encode_sex(self) -> int:
        return {"male": 1, "female": 2}[self.sex]

    # 승선 항구를 숫자로 인코딩한다: S(사우샘프턴) → 1, C(셰르부르) → 2, Q(퀸스타운) → 3
    # 승선 항구가 빈 값(None, train.csv에 2명)이면 S로 보고 1을 돌려준다 (S는 가장 많은 승선 항구)
    def encode_embarked(self) -> int:
        if self.embarked is None:
            return 1
        return {"S": 1, "C": 2, "Q": 3}[self.embarked]

    # 운임을 3등분해서 숫자로 인코딩한다: 상 → 1, 중 → 2, 하 → 3
    # 기준: train.csv 운임을 인원수가 비슷하게 셋으로 나눈 경계값 (pandas qcut(q=3)과 같음, 하 308명·중 288명·상 295명)
    #   8.6625 이하 → 하, 26 이하 → 중, 26 초과 → 상. test.csv도 같은 기준을 쓴다
    # 운임 범위(0~512)를 같은 폭으로 자르면 891명 중 871명이 하에 몰려서 이 방식을 쓰지 않음
    # 운임이 빈 값(None, test.csv에 1명)이면 가장 싼 구간인 하로 보고 3을 돌려준다
    #   운임 0원(train 15명·test 2명)도 8.6625 이하라서 하(3)로 인코딩된다
    def encode_fare(self) -> int:
        if self.fare is None:
            return 3
        if self.fare <= 8.6625:
            return 3
        if self.fare <= 26:
            return 2
        return 1

    # 나이를 생애 단계 5개로 나눠 숫자로 인코딩한다
    #   유아기 → 1 (13세 미만), 청소년 → 2 (13~17세), 청년 → 3 (18~34세), 중년 → 4 (35~59세), 노년기 → 5 (60세 이상)
    # 나이에 소수가 있어서(아기 0.42세, 추정 나이 28.5세 등) "미만(<)"으로 비교한다
    # 나이가 빈 값(None, train 177명·test 86명)이면 0(모름)을 돌려준다
    #   0이 "유아기보다 어림"처럼 읽힐 수 있어서, 순서를 따지는 모델(Logistic Regression·KNN)에 쓸 때는 주의
    def encode_age(self) -> int:
        if self.age is None:
            return 0
        if self.age < 13:
            return 1
        if self.age < 18:
            return 2
        if self.age < 35:
            return 3
        if self.age < 60:
            return 4
        return 5

    # 객실 등급을 숫자로 인코딩한다: 1등석 → 1, 2등석 → 2, 3등석 → 3
    # CSV 값이 이미 숫자 1·2·3이고 빈 값도 없어서 그대로 돌려준다 (다른 특성처럼 encode_*()로 꺼내 쓰려고 둔 메서드)
    # 운임 인코딩(상 1·중 2·하 3)과 같은 방향: 숫자가 작을수록 좋은 등급
    def encode_pclass(self) -> int:
        return self.pclass

    # 이름에서 타이틀(호칭)을 뽑아 숫자로 인코딩한다
    #   이름 모양은 "성, 타이틀. 이름"이라 쉼표 뒤부터 첫 마침표 앞까지가 타이틀 (예: "Braund, Mr. Owen Harris" → Mr)
    # Mr → 1, Miss(Ms·Mlle 포함) → 2, Mrs(Mme 포함) → 3, Master(남자 아이) → 4
    # 드문 타이틀은 생존율이 크게 달라서 하나로 묶지 않고 셋으로 나눈다 (train.csv 생존율)
    #   성직자 Rev → 5 (6명 중 0명, 0%. 다른 고위층과 섞으면 생존율을 왜곡하는 이상치라 따로 둠)
    #   의사·박사·군인 Dr·Col·Major·Capt → 6 (Dr 42.9%, 군인 40%로 비슷해서 하나로)
    #   귀족 Don·Dona·Jonkheer·Lady·Sir·the Countess → 7 (60%. Dona는 test.csv에만 있음)
    # train.csv·test.csv의 타이틀 18가지가 모두 들어 있고, 목록에 없는 타이틀이 오면 KeyError가 난다
    def encode_title(self) -> int:
        title = self.name.split(",")[1].split(".")[0].strip()
        return {
            "Mr": 1,
            "Miss": 2, "Ms": 2, "Mlle": 2,
            "Mrs": 3, "Mme": 3,
            "Master": 4,
            "Rev": 5,
            "Dr": 6, "Col": 6, "Major": 6, "Capt": 6,
            "Don": 7, "Dona": 7, "Jonkheer": 7, "Lady": 7, "Sir": 7, "the Countess": 7,
        }[title]

