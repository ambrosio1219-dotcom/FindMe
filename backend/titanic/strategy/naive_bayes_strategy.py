from sklearn.naive_bayes import GaussianNB

from .learning_strategy import LearningStrategy


# 나이브 베이즈: 피처끼리 서로 상관없다고 보고, 피처별 확률을 곱해 생존 확률을 구한다
class NaiveBayesStrategy(LearningStrategy):

    def __init__(self):
        super().__init__("NaiveBayes")

    def create_model(self):
        return GaussianNB()
