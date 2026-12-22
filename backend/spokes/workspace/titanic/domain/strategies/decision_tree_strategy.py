from sklearn.tree import DecisionTreeClassifier

from .learning_strategy import LearningStrategy


# 결정 트리: "여자인가?", "1등석인가?" 같은 질문을 이어 붙여 생존·사망을 나눈다
class DecisionTreeStrategy(LearningStrategy):

    def __init__(self):
        super().__init__("DecisionTree")

    def create_model(self):
        return DecisionTreeClassifier(random_state=42)
