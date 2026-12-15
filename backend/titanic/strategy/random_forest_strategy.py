from sklearn.ensemble import RandomForestClassifier

from .learning_strategy import LearningStrategy


# 랜덤 포레스트: 결정 트리 100개를 만들어 다수결로 정한다
class RandomForestStrategy(LearningStrategy):

    def __init__(self):
        super().__init__("RandomForest")

    def create_model(self):
        return RandomForestClassifier(n_estimators=100, random_state=42)
