# [추가 12/16] 전처리 적용(ExtractInteractor.preprocess, POST /titanic/preprocess) 테스트
# 실행: backend 폴더에서 python -m pytest spokes/workspace/titanic/test_preprocess.py -v
import copy

import pytest

# [수정 12/21] 옛 DashboardService 대신 추출 인터랙터 + CSV 저장소
from spokes.workspace.titanic.adapter.outbound.repositories.titanic_csv_repository import TitanicCsvRepository
from spokes.workspace.titanic.use_cases.interactors.extract_interactor import ExtractInteractor


def rules(**changes):
    base = {"excluded_columns": [], "pclass_scale": "ordinal", "missing_choices": [], "outlier_choices": []}
    return {**base, **changes}


@pytest.fixture(scope="module")
def train():
    return ExtractInteractor(TitanicCsvRepository()).extract_train_data()


def row_of(result, passenger_id):
    row = next(row for row in result["rows"] if row["passenger_id"] == passenger_id)
    return dict(zip(result["columns"], row["values"])), row["changed_columns"]


# 아무것도 고르지 않으면: 891명 그대로, 정답 Survived 포함 12열, 바뀐 값 없음, 결측은 None으로 남음
def test_keep_everything(train):
    result = ExtractInteractor(TitanicCsvRepository()).preprocess(train, rules())
    assert result["before_count"] == result["after_count"] == 891
    assert result["columns"][:2] == ["PassengerId", "Survived"] and len(result["columns"]) == 12
    assert result["filled_count"] == result["clipped_count"] == 0
    assert not any(row["changed_columns"] for row in result["rows"])
    values, _ = row_of(result, 6)
    assert values["Age"] is None and values["Name"] == "Moran, Mr. James"


# 나이 중앙값 채우기: 결측 177칸을 28로 채우고 그 칸을 바뀐 열로 표시. 원본 train은 그대로
def test_fill_age_median_keeps_original(train):
    original = copy.deepcopy(train)
    result = ExtractInteractor(TitanicCsvRepository()).preprocess(train, rules(missing_choices=[{"column": "Age", "method": "fill_median"}]))
    assert result["filled_count"] == 177
    assert result["filled_values"] == [{"column": "Age", "method": "fill_median", "value": "28"}]
    assert row_of(result, 6) == ({**row_of(result, 6)[0], "Age": "28"}, ["Age"])
    assert sum(1 for row in result["rows"] if row["changed_columns"]) == 177
    assert train == original


# 제외·척도·행 삭제·경계값: 제외한 열은 결과에서 빠지고, 승선 항구 결측 2행 삭제, 운임 이상치 116칸은 경계값으로
def test_exclude_drop_and_clip(train):
    result = ExtractInteractor(TitanicCsvRepository()).preprocess(train, rules(
        excluded_columns=["PassengerId", "Name", "Ticket", "Cabin"],
        pclass_scale="nominal",
        missing_choices=[{"column": "Embarked", "method": "drop_rows"}],
        outlier_choices=[{"column": "Fare", "method": "clip"}],
    ))
    assert result["columns"] == ["Survived", "Pclass", "Sex", "Age", "SibSp", "Parch", "Fare", "Embarked"]
    assert result["excluded_columns"] == ["PassengerId", "Name", "Ticket", "Cabin"]
    assert {"column": "Pclass", "measurement_scale": "nominal"} in result["feature_scales"]
    assert result["after_count"] == 889
    assert result["clipped_count"] == 116
    high = next(f for f in ExtractInteractor(TitanicCsvRepository()).diagnose_features(train) if f["column"] == "Fare")["outlier_high"]
    assert max(float(dict(zip(result["columns"], row["values"]))["Fare"]) for row in result["rows"]) == pytest.approx(high, abs=1e-4)


# 제외한 피처에 고른 처리 방법은 쓰지 않는다 (나이를 빼면 나이 결측 행 삭제도 하지 않음)
def test_excluded_column_choices_are_ignored(train):
    result = ExtractInteractor(TitanicCsvRepository()).preprocess(train, rules(
        excluded_columns=["Age"], missing_choices=[{"column": "Age", "method": "drop_rows"}],
    ))
    assert result["after_count"] == 891 and "Age" not in result["columns"]


# 그 피처에 없는 처리 방법(나이 최빈값 채우기, 결측 없는 열 채우기)은 오류
def test_rejects_unavailable_method(train):
    with pytest.raises(ValueError, match="Age"):
        ExtractInteractor(TitanicCsvRepository()).preprocess(train, rules(missing_choices=[{"column": "Age", "method": "fill_mode"}]))
    with pytest.raises(ValueError, match="Sex"):
        ExtractInteractor(TitanicCsvRepository()).preprocess(train, rules(missing_choices=[{"column": "Sex", "method": "fill_mode"}]))
