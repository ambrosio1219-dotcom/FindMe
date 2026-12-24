# [추가 12/18] 서울 CCTV 09 배분 시뮬레이션 테스트: Builder · Strategy 6개 · Handler 3개 · 배분 기준(교수님 로그 회귀·A·B) · POST /seoul/allocation
# [수정 12/18] 계산을 교수님 seoul_service.py(c68fd6b)와 같게 바꿔서, 교수님 코드로 계산한 결과와 맞는지 본다
# 실행: backend 폴더에서 python -m pytest spokes/workspace/seoul/test_allocation.py -v
import subprocess
import sys
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

import main
import rate_limit
from spokes.workspace.seoul.adapter.inbound.api.v1.router.seoul_router import ALLOCATION_LIMIT
from spokes.workspace.seoul.domain.builders.allocation_builder import AllocationBuilder, AllocationConditionError
from spokes.workspace.seoul.domain.handlers.budget_handler import BudgetHandler
from spokes.workspace.seoul.domain.handlers.constraint_handler import ConstraintHandler
from spokes.workspace.seoul.domain.handlers.fairness_handler import FairnessHandler
from spokes.workspace.seoul.adapter.outbound.repositories.seoul_file_repository import SeoulFileRepository
from spokes.workspace.seoul.use_cases.interactors.allocation_interactor import STRATEGIES
from spokes.workspace.seoul.domain.services.gain_service import GainService
from spokes.workspace.seoul.use_cases.interactors.indicator_reader import read_indicator_frame

BACKEND_DIR = Path(__file__).resolve().parents[3]
client = TestClient(main.app)
DEFAULT = {"year": 2027, "total": 1000, "minimum": 10, "maximum": 150}  # 교수님 화면 기본값
OBJECTIVES = ["log_regression", "arrest_gap", "linear_regression"]
# 교수님 seoul_service.py(c68fd6b)를 그대로 돌린 정수계획법 결과(1,000대, 구별 10~150대). 나머지 18개 구는 10대
PROFESSOR_IP = {"마포구": 150, "송파구": 150, "종로구": 150, "중구": 150, "노원구": 97, "서초구": 85, "강서구": 38}
# 같은 조건에서 교수님 코드로 계산한 배분안(_merge.csv 구 순서: 강남구, 강동구, … 중랑구)과 서울 예상 검거율(%)
PROFESSOR_PLANS = {
    "proportional": ([68, 42, 31, 46, 52, 39, 43, 33, 42, 27, 38, 34, 43, 31, 44, 30, 32, 54, 38, 49, 32, 40, 35, 37, 40], 72.22),
    "weighted": ([46, 43, 30, 45, 43, 38, 40, 34, 46, 37, 40, 41, 44, 37, 44, 32, 37, 52, 40, 44, 35, 39, 34, 42, 37], 72.22),
    "genetic": ([10, 10, 10, 87, 10, 10, 10, 10, 66, 10, 10, 10, 142, 10, 70, 10, 10, 150, 10, 16, 10, 10, 149, 150, 10], 72.24),
}


@pytest.fixture(scope="module")
def districts():
    return SeoulFileRepository().read_districts()


@pytest.fixture(scope="module")
def gains(districts):
    frame = read_indicator_frame(SeoulFileRepository())
    return {objective: GainService().gain(objective, districts, frame) for objective in OBJECTIVES}


@pytest.fixture(scope="module")
def indicators():
    return read_indicator_frame(SeoulFileRepository()).set_index("district")


@pytest.fixture(scope="module")
def plan(districts, gains):
    # 기본 조건(1,000대, 구별 10~150대)의 배분안을 (전략, 기준)마다 한 번만 계산한다
    cache = {}

    def allocate(strategy, objective="log_regression"):
        if (strategy, objective) not in cache:
            cache[strategy, objective] = STRATEGIES[strategy].allocate(build(districts, gains, strategy=strategy, objective=objective))
        return cache[strategy, objective]

    return allocate


def build(districts, gains, total=1000, minimum=10, maximum=150, strategy="integer_programming", objective="log_regression"):
    return (
        AllocationBuilder().year(2027).total(total).minimum(minimum).maximum(maximum)
        .strategy(strategy).objective(objective).districts(districts).gain(gains[objective]).build()
    )


def effect(request, allocated):
    # 배분안의 효과 합 = 정수계획법·탐욕·유전 알고리즘이 최대화하는 값
    return sum(request.gain(i, allocated[district.district]) for i, district in enumerate(request.districts))


def test_seoul_model_reads_merge_schema(districts):
    assert len(districts) == 25
    songpa = next(district for district in districts if district.district == "송파구")
    # _merge.csv 송파구 줄: 4269, 범죄 4714, 검거 3266, 인구 649759
    assert (songpa.cctv_count, songpa.crime_count, songpa.arrest_count, songpa.population) == (4269, 4714, 3266, 649759)
    with pytest.raises(AttributeError):
        songpa.population = 0  # 프로퍼티는 읽기 전용


@pytest.mark.parametrize("name", sorted(STRATEGIES))
@pytest.mark.parametrize("total, minimum, maximum", [(1000, 10, 150), (777, 5, 60), (250, 10, 10), (3750, 10, 150)])
def test_every_strategy_keeps_total_and_bounds(districts, gains, name, total, minimum, maximum):
    request = build(districts, gains, total, minimum, maximum, name)
    allocated = STRATEGIES[name].allocate(request)
    assert set(allocated) == {district.district for district in request.districts}
    assert all(isinstance(count, int) and minimum <= count <= maximum for count in allocated.values())
    assert sum(allocated.values()) == total


def test_equal_strategy_gives_same_count(districts, gains):
    assert set(STRATEGIES["equal"].allocate(build(districts, gains, strategy="equal")).values()) == {40}


@pytest.mark.parametrize("name, key", [("weighted", "need_score"), ("proportional", "crime_count")])
def test_share_strategies_follow_their_weights(districts, gains, indicators, name, key):
    # 가중치 배분 = 05 치안 수요 점수(교수님 _demand와 같은 식), 비례 배분 = 범죄 발생 건수(교수님 c68fd6b)
    weight = indicators[key].to_dict()
    allocated = STRATEGIES[name].allocate(build(districts, gains, strategy=name))
    ordered = sorted(weight, key=lambda district: -weight[district])
    # 가중치가 큰 구가 작은 구보다 적게 받지 않는다
    assert all(allocated[a] >= allocated[b] for a, b in zip(ordered, ordered[1:]))
    assert allocated[ordered[0]] > allocated[ordered[-1]]


def test_integer_programming_matches_professor_solution(districts, gains, plan):
    request = build(districts, gains)
    allocated = plan("integer_programming")
    assert allocated == {district.district: PROFESSOR_IP.get(district.district, 10) for district in districts}
    # 로그 모델은 1대당 효과가 줄어들기만 해서 한 대씩 고르는 탐욕도 최적이다(효과 합이 같다)
    assert effect(request, plan("greedy")) == pytest.approx(effect(request, allocated), abs=1e-9)


@pytest.mark.parametrize("name", sorted(PROFESSOR_PLANS))
def test_share_and_genetic_match_professor_plans(districts, plan, name):
    assert [plan(name)[district.district] for district in districts] == PROFESSOR_PLANS[name][0]


def test_genetic_is_reproducible_and_below_optimum(districts, gains, plan):
    request = build(districts, gains, strategy="genetic")
    first = plan("genetic")
    assert STRATEGIES["genetic"].allocate(request) == first  # 시드 42로 고정
    assert effect(request, plan("equal")) < effect(request, first) <= effect(request, plan("integer_programming")) + 1e-9


@pytest.mark.parametrize("objective", OBJECTIVES)
def test_integer_programming_maximizes_each_objective(districts, gains, plan, objective):
    # 같은 조건·배분 기준에서 정수계획법의 효과 합이 다른 어느 전략보다 작지 않다
    request = build(districts, gains, objective=objective)
    totals = {name: effect(request, plan(name, objective)) for name in STRATEGIES}
    assert all(totals["integer_programming"] >= value - 1e-9 for value in totals.values())
    assert totals["integer_programming"] > totals["equal"]


@pytest.mark.parametrize("total", [1, 2500, 4999])
def test_integer_programming_finishes_on_widest_range(districts, gains, total):
    # [추가 12/23] 화면에서 고를 수 있는 가장 넓은 범위에서도 시간 상한(10초) 안에 최적 배분을 찾는다 (못 찾으면 ValueError)
    request = build(districts, gains, total, 0, 200)
    allocated = STRATEGIES["integer_programming"].allocate(request)
    assert effect(request, allocated) == pytest.approx(effect(request, STRATEGIES["greedy"].allocate(request)), abs=1e-9)


def test_arrest_gap_fills_lowest_arrest_rate_first(plan, indicators):
    # A: 정수계획법이 검거율이 가장 낮은 5개 구에 150대씩, 검거율이 가장 높은 구(종로구)에는 최소 10대만 준다
    allocated = plan("integer_programming", "arrest_gap")
    lowest = indicators["arrest_rate"].sort_values().index[:5]
    assert all(allocated[district] == 150 for district in lowest)
    assert allocated[indicators["arrest_rate"].idxmax()] == 10


def test_linear_regression_scores_follow_expected_arrests(indicators):
    # B: 점수 = 신규 1대당 예상 추가 검거 건수 = 기울기 × (1000 / 인구) / 100 × 발생 건수 → 인구 1만 명당 발생 건수에 비례
    scores = pd.Series(GainService().scores("linear_regression", indicators.reset_index()))
    below = indicators.index[indicators["arrest_rate"] < 100]
    assert (scores[below] > 0).all()
    assert (scores.drop(below) == 0).all() and "종로구" not in below  # 이미 100% 이상이면 더 오를 수 없다
    ratio = scores[below] / indicators.loc[below, "crime_per_10000"]
    assert ratio.max() - ratio.min() < 1e-9  # 비례 상수 = 기울기 / 1,000,000으로 모든 구가 같다


def test_linear_regression_rejects_non_positive_slope():
    # CCTV가 많은 구일수록 검거율이 낮은 데이터면 선형 회귀 기준을 쓸 수 없다고 알려 준다(API 400)
    frame = pd.DataFrame({
        "cctv_per_1000": [1.0, 2.0, 3.0], "arrest_rate": [80.0, 70.0, 60.0],
        "population": [100_000, 200_000, 300_000], "crime_count": [1_000, 2_000, 3_000],
    })
    with pytest.raises(AllocationConditionError, match="선형 회귀 기준"):
        GainService.regression_scores(frame)


@pytest.mark.parametrize("total, minimum, maximum, message", [
    (1000, 160, 150, "최소 대수를 최대 대수 이하로"),
    (5000, 10, 150, "250~3,750대 범위로"),
    (100, 10, 150, "250~3,750대 범위로"),
])
def test_builder_rejects_impossible_conditions(districts, gains, total, minimum, maximum, message):
    with pytest.raises(AllocationConditionError, match=message):
        build(districts, gains, total, minimum, maximum)


def test_builder_rejects_duplicated_districts(districts, gains):
    with pytest.raises(ValueError, match="같은 구 이름"):
        AllocationBuilder().year(2027).total(1000).minimum(10).maximum(150).strategy("equal").objective("log_regression") \
            .districts([*districts, districts[0]]).gain(gains["log_regression"]).build()


def test_handler_chain_reports_each_failure(districts, gains, plan):
    request = build(districts, gains)
    names = [district.district for district in request.districts]
    chain = BudgetHandler()
    chain.set_next(ConstraintHandler()).set_next(FairnessHandler())

    good = plan("integer_programming")
    assert [(check.name, check.passed) for check in chain.handle(request, good)] == [
        ("budget", True), ("constraint", True), ("fairness", True),
    ]
    # 한 구에 몰고(형평성), 한 구는 최소보다 적게(제약), 합은 그대로 1,000대(총량 통과)
    bad = {name: 10 for name in names}
    bad[names[0]] = 1000 - 10 * 23 - 5
    bad[names[1]] = 5
    assert [(check.name, check.passed) for check in chain.handle(request, bad)] == [
        ("budget", True), ("constraint", False), ("fairness", False),
    ]
    bad.pop(names[2])  # 구 하나가 빠지면 총량도 어긋난다
    checks = chain.handle(request, bad)
    assert [check.passed for check in checks] == [False, False, False]
    assert names[2] in checks[1].message


def test_api_allocation_default():
    # 배분 기준을 보내지 않으면 교수님 방식(로그 회귀). 응답은 교수님 필드 + objective·checks
    response = client.post("/seoul/allocation", json={**DEFAULT, "strategy": "integer_programming"})
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"year", "total", "minimum", "maximum", "strategy", "current_arrest_rate", "expected_arrest_rate",
                         "districts", "objective", "checks"}
    assert body["objective"] == "log_regression"
    assert (body["current_arrest_rate"], body["expected_arrest_rate"]) == (72.11, 72.24)  # 교수님 코드 결과와 같다
    rows = body["districts"]
    assert set(rows[0]) == {"district", "current_cctv", "added_cctv", "current_arrest_rate", "expected_arrest_rate"}
    assert {row["district"]: row["added_cctv"] for row in rows} == {row["district"]: PROFESSOR_IP.get(row["district"], 10) for row in rows}
    assert all(row["expected_arrest_rate"] >= row["current_arrest_rate"] for row in rows)
    assert [check["passed"] for check in body["checks"]] == [True, True, True]


def test_api_allocation_fairness_warning():
    # A 기준·최대 200대면 정수계획법이 검거율이 가장 낮은 구에 200대(20%)를 줘서 형평성만 미충족으로 알려 준다
    body = client.post("/seoul/allocation", json={**DEFAULT, "maximum": 200, "strategy": "integer_programming", "objective": "arrest_gap"}).json()
    assert [check["passed"] for check in body["checks"]] == [True, True, False]


@pytest.mark.parametrize("objective", ["arrest_gap", "linear_regression"])
def test_api_allocation_arrest_objectives(plan, objective):
    body = client.post("/seoul/allocation", json={**DEFAULT, "strategy": "integer_programming", "objective": objective}).json()
    assert body["objective"] == objective
    # API가 고른 배분 기준으로 계산했는지: 같은 기준으로 정수계획법을 직접 돌린 결과와 같다
    assert {row["district"]: row["added_cctv"] for row in body["districts"]} == plan("integer_programming", objective)
    # 예상 검거율은 배분 기준과 상관없이 교수님 로그 모델로 계산해서, 로그 기준 정수계획법(72.24%)을 넘지 않는다
    assert body["current_arrest_rate"] < body["expected_arrest_rate"] <= 72.24


@pytest.mark.parametrize("strategy", sorted(PROFESSOR_PLANS))
def test_api_allocation_matches_professor_rates(strategy):
    body = client.post("/seoul/allocation", json={**DEFAULT, "strategy": strategy}).json()
    assert [row["added_cctv"] for row in body["districts"]] == PROFESSOR_PLANS[strategy][0]
    assert (body["current_arrest_rate"], body["expected_arrest_rate"]) == (72.11, PROFESSOR_PLANS[strategy][1])


@pytest.mark.parametrize("change, status, detail", [
    ({"minimum": 200, "strategy": "equal"}, 400, "최소 대수를 최대 대수 이하로"),
    ({"total": 5000, "strategy": "equal"}, 400, "범위로 설정해 주세요"),
    ({"strategy": "unknown"}, 422, None),
    ({"strategy": "equal", "objective": "unknown"}, 422, None),
    ({"total": 0, "strategy": "equal"}, 422, None),
    ({"total": 5001, "strategy": "equal"}, 422, None),  # [추가 12/23] 위쪽 한도 = 화면 슬라이더의 최댓값
    ({"minimum": 201, "strategy": "equal"}, 422, None),
    ({"maximum": 201, "strategy": "equal"}, 422, None),
    ({"year": 10000, "strategy": "equal"}, 422, None),
])
def test_api_allocation_errors(change, status, detail):
    response = client.post("/seoul/allocation", json={**DEFAULT, **change})
    assert response.status_code == status
    if detail:
        assert detail in response.json()["detail"]


def test_api_allocation_is_limited(monkeypatch):
    # [추가 12/23] 계산은 모두 합쳐 10분에 60번까지 (rate_limit.py)
    now = [1_000_000.0]
    monkeypatch.setattr(rate_limit, "time", lambda: now[0])
    ALLOCATION_LIMIT.used.clear()
    body = {**DEFAULT, "strategy": "equal"}
    assert [client.post("/seoul/allocation", json=body).status_code for _ in range(60)] == [200] * 60
    response = client.post("/seoul/allocation", json=body)
    assert response.status_code == 429 and "잠시 후" in response.json()["detail"]
    now[0] += 10 * 60
    assert client.post("/seoul/allocation", json=body).status_code == 200  # 10분이 지나면 다시 받는다


def test_import_main_does_not_load_scipy():
    # 운영(Vercel)에서 import main이 가볍게 유지되는지: scipy·numpy·pandas는 배분 요청 때만 불러온다
    code = "import sys, main; assert not {'scipy', 'numpy', 'pandas'} & set(sys.modules)"
    subprocess.run([sys.executable, "-c", code], cwd=BACKEND_DIR, check=True, capture_output=True)
