from sklearn.neighbors import KNeighborsClassifier

from .learning_strategy import LearningStrategy


# KNN: 가장 비슷한 승객 5명을 찾아 다수결로 정한다
class KnnStrategy(LearningStrategy):

    def __init__(self):
        super().__init__("KNN")

    def create_model(self):
        return KNeighborsClassifier(n_neighbors=5)
