from sklearn.linear_model import LogisticRegression

from .learning_strategy import LearningStrategy


# 로지스틱 회귀: 피처에 가중치를 곱해 더한 값을 0~1 사이 생존 확률로 바꾼다
class LogisticRegressionStrategy(LearningStrategy):

    def __init__(self):
        super().__init__("LogisticRegression")

    def create_model(self):
        return LogisticRegression(max_iter=1000)
