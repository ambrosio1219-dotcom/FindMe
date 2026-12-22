# 학습 서비스(TitanicInteractor, 옛 TitanicService) 테스트
# 범위: preprocess → modeling → learning(교차검증 점수) → postprocessing(예측)까지. submit은 제외
# 실행: backend 폴더에서 python -m pytest spokes/workspace/titanic/test_titanic.py -v
import pytest

# [수정 12/21] 옛 app/services 대신 인터랙터 + CSV 저장소
from spokes.workspace.titanic.adapter.outbound.repositories.titanic_csv_repository import TitanicCsvRepository
from spokes.workspace.titanic.use_cases.interactors.extract_interactor import ExtractInteractor
from spokes.workspace.titanic.use_cases.interactors.titanic_interactor import TitanicInteractor
from spokes.workspace.titanic.domain.strategies.random_forest_strategy import RandomForestStrategy


# 테스트마다 전처리까지 끝난 새 서비스를 하나씩 만든다 (앞 테스트에서 고른 전략이 섞이지 않게)
@pytest.fixture
def service():
    titanic = TitanicInteractor(TitanicCsvRepository())
    titanic.preprocess()
    return titanic


class TestTitanic:

    # 전처리: train 891명·test 418명이 피처 6개 숫자로 바뀌고, 빈 값이 없어야 한다
    def test_preprocess(self, service):
        assert service.train.shape == (891, 6)
        assert service.test.shape == (418, 6)
        assert list(service.train.columns) == TitanicInteractor.FEATURE_COLUMNS
        assert not service.train.isna().any().any()
        assert not service.test.isna().any().any()
        assert service.label.isin([0, 1]).all()
        assert int(service.label.sum()) == 342  # 학습 데이터 생존자 수
        assert service.test_ids[0] == 892 and len(service.test_ids) == 418

    # 스코어링: 전략을 고르지 않으면 전략 전부의 교차검증 정확도를 낸다
    # 모두 "사망"으로 찍었을 때 정확도(549 ÷ 891 = 61.6%)보다 높아야 실제로 학습한 것
    def test_learning_scores_every_strategy(self, service):
        scores = service.learning()
        assert set(scores) == {strategy.name for strategy in service.strategies}
        baseline = 1 - 342 / 891
        for name, score in scores.items():
            assert baseline < score <= 1, name

    # 스코어링: modeling()으로 전략을 고르면 그 전략 하나만 점수를 내고,
    # 다시 돌려도 같은 점수가 나온다 (교차검증 분할과 모델의 random_state가 고정돼 있어서)
    def test_learning_selected_strategy(self, service):
        service.modeling(RandomForestStrategy())
        first = service.learning()
        assert list(first) == ["RandomForest"]
        assert service.learning() == first

    # 후처리: 전략마다 전체 train으로 학습한 뒤 test 418명의 생존(1)·사망(0)을 예측한다
    def test_postprocessing_every_strategy(self, service):
        for strategy in service.strategies:
            predictions = service.postprocessing(strategy)
            assert len(predictions) == 418, strategy.name
            assert set(predictions) <= {0, 1}, strategy.name
            assert service.strategy is strategy
            assert service.predictions == predictions

    # [추가 12/16] 접기별 점수: 5겹이라 점수 5개가 나오고, 그 평균이 learning() 점수와 같아야 한다
    def test_cross_validate_fold_scores(self, service):
        strategy = RandomForestStrategy()
        fold_scores = strategy.cross_validate(service.train, service.label)
        assert len(fold_scores) == 5
        assert all(0 <= score <= 1 for score in fold_scores)
        assert service.learning(strategy)["RandomForest"] == pytest.approx(sum(fold_scores) / 5)

    # [추가 12/16] 성능 비교(GET /titanic/scores): 결과 파일의 모델이 지금 등록된 전략과 같아야 한다
    # (전략을 추가·삭제하고 python -m spokes.workspace.titanic.evaluate_titanic을 다시 안 돌리면 여기서 실패한다)
    def test_model_scores_match_strategies(self, service):
        scores = ExtractInteractor(TitanicCsvRepository()).get_model_scores()
        assert sorted(score["name"] for score in scores) == sorted(strategy.name for strategy in service.strategies)
        assert [score["accuracy"] for score in scores] == sorted((score["accuracy"] for score in scores), reverse=True)
        baseline = (1 - 342 / 891) * 100
        for score in scores:
            assert baseline < score["accuracy"] <= 100, score["name"]
            assert score["accuracy_std"] >= 0, score["name"]

    # 순서 지키기: 전처리 전에 스코어링하거나, 전략을 고르기 전에 후처리하면 안내 메시지와 함께 막는다
    def test_requires_previous_steps(self, service):
        with pytest.raises(RuntimeError, match="preprocess"):
            TitanicInteractor(TitanicCsvRepository()).learning()
        with pytest.raises(RuntimeError, match="modeling"):
            service.postprocessing()
