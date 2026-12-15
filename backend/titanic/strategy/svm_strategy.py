from sklearn.svm import SVC

from .learning_strategy import LearningStrategy


# SVM: 생존·사망 두 그룹 사이에 가장 넓은 간격으로 경계선을 긋는다 (rbf = 곡선 경계)
class SvmStrategy(LearningStrategy):

    def __init__(self):
        super().__init__("SVM")

    def create_model(self):
        return SVC(kernel="rbf")
