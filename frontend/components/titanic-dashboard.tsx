"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, List, Ship } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { FeatureTable } from "@/components/feature-table";
import { PreprocessResultView, type PreprocessResult } from "@/components/preprocess-result";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

// [수정 12/16] 단계 목록(1. 데이터 탐색 …) 대신 번호 붙은 섹션(01~05)으로 나눔. 위쪽 "목차 보기" 메뉴가 같은 목록으로 각 섹션에 이동
// afterApply = 02에서 "전처리 적용"을 눌러야 생기는 섹션 (그 전엔 목차에서 누를 수 없음)
const SECTIONS = [
  { id: "titanic-explore", title: "데이터 탐색", afterApply: false },
  { id: "titanic-preprocess", title: "데이터 진단 및 전처리", afterApply: false },
  { id: "titanic-preprocessed", title: "전처리 결과", afterApply: true },
  { id: "titanic-training", title: "모델 학습", afterApply: false },
  { id: "titanic-prediction", title: "생존 예측", afterApply: false },
];
// 통계 4칸은 백엔드 GET /titanic(backend/titanic/controller/titanic_controller.py의 get_titanic)에서 받아옴
// [수정 12/10] 백엔드 Pydantic 모델(backend/titanic/model/titanic_model.py의 TitanicStat)과 같은 모양
// 백엔드는 영어 key와 value만 보냄. 한글 라벨·단위는 아래 STAT_LABELS에서 key로 찾아 붙인다
type StatKey = "train_count" | "test_count" | "train_survived" | "train_survival_rate";
type Stat = { key: StatKey; value: number };
const STAT_LABELS: Record<StatKey, { label: string; unit: string }> = {
  train_count: { label: "학습 데이터", unit: "명" },
  test_count: { label: "테스트 데이터", unit: "명" },
  train_survived: { label: "학습 데이터 생존자", unit: "명" },
  train_survival_rate: { label: "학습 데이터 생존율", unit: "%" },
};
// [추가 12/11] 명단 페이지가 있는 칸과 그 주소 (생존율 칸은 없음)
// [수정 12/16] "명단" 버튼 대신 칸 전체가 명단 페이지로 가는 링크
const STAT_LIST_PAGES: Partial<Record<StatKey, string>> = {
  train_count: "/titanic/passengers",
  test_count: "/titanic/test-passengers",
  train_survived: "/titanic/survivors",
};
// 타이타닉 사주: 백엔드 GET /titanic/fortune?pclass=1~3 이 돌려주는 회원 한 명의 결과
// (GET /titanic/predict도 같은 모양이지만, [수정 12/16]부터 화면의 생존 예측은 POST /predict를 씀)
// [수정 12/10] 백엔드 SurvivalPrediction과 같은 모양. result(한글 "생존"/"사망") → survived(true/false)
type Fortune = {
  name: string;
  sex: "male" | "female";
  age: number;
  survival_rate: number;
  survived: boolean;
  similar_count: number;
  similar_survived: number;
};
// [수정 12/16] 알고리즘 성능 비교: 예시 숫자(MODELS) 대신 백엔드 GET /titanic/scores 의 실제 5겹 교차검증 결과
// 백엔드 ModelScore(backend/titanic/model/processing_model.py)와 같은 모양. accuracy = 평균 정확도(%), accuracy_std = 표준편차(%p)
type ModelScore = { name: string; accuracy: number; accuracy_std: number };
// [추가 12/16] 05 생존 예측: 백엔드 POST /predict 응답 (PredictResult와 같은 모양)
// survived = 학습된 모델의 판정, survival_rate = 모델이 낸 생존 확률(%), model_name = 예측에 쓴 학습 전략 이름
type Prediction = { survived: boolean; survival_rate: number; model_name: string };
const AGE_ERROR = "나이는 0~100 사이의 정수로 입력해 주세요.";

// 섹션 하나: "01 데이터 탐색" 같은 제목 + 내용. 목차 메뉴가 id로 찾아 이동함
function Section({ index, children }: { index: number; children: ReactNode }) {
  const { id, title } = SECTIONS[index];
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-4 flex-col gap-4">
      <h2 id={`${id}-title`} className="text-lg font-semibold">
        {String(index + 1).padStart(2, "0")} {title}
      </h2>
      {children}
    </section>
  );
}

// 타이타닉 생존자 예측 대시보드 (타이타닉 페이지 히어로 사진 아래)
export function TitanicDashboard() {
  const [stats, setStats] = useState<Stat[]>([]);
  const [statsError, setStatsError] = useState("");
  useEffect(() => {
    api<Stat[]>("/titanic").then(setStats, (error: Error) => setStatsError(error.message));
  }, []);

  // [추가 12/16] 02 섹션에서 "전처리 적용"을 누르면 받는 결과. 있으면 03 전처리 결과 섹션을 그림
  const [preprocessed, setPreprocessed] = useState<PreprocessResult | null>(null);

  const [scores, setScores] = useState<ModelScore[]>([]);
  const [scoresError, setScoresError] = useState("");
  useEffect(() => {
    api<ModelScore[]>("/titanic/scores").then(setScores, (error: Error) => setScoresError(error.message));
  }, []);

  // 사주: 고른 등급이 바뀔 때마다 백엔드에 다시 물어봄
  const [pclass, setPclass] = useState("1");
  const [fortunes, setFortunes] = useState<Fortune[]>([]);
  const [fortuneError, setFortuneError] = useState("");
  useEffect(() => {
    api<Fortune[]>(`/titanic/fortune?pclass=${pclass}`).then(setFortunes, (error: Error) => setFortuneError(error.message));
  }, [pclass]);

  // 나의 생존 가능성 예측: 성별·나이·등급을 고르고 버튼을 누르면 백엔드에 물어봄
  const [sex, setSex] = useState("female");
  const [age, setAge] = useState("25");
  const [myPclass, setMyPclass] = useState("1");
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [predictError, setPredictError] = useState("");
  // [수정 12/16] GET /titanic/predict(비슷한 승객 생존율) 대신 POST /predict(학습된 모델)로 보냄. 본문은 백엔드 PredictRequest와 같은 모양
  function predict() {
    setPredictError("");
    // 빈칸·소수·음수는 보내기 전에 막음 (Number("")가 0이 되어 0세로 예측해 버리므로)
    if (!/^\d+$/.test(age)) {
      setPredictError(AGE_ERROR);
      return;
    }
    api<Prediction>("/predict", { sex, age: Number(age), pclass: Number(myPclass) }).then(setPrediction, (error: Error) =>
      // 성별·등급은 목록에서 고르므로 422(잘못된 입력)는 나이 때문 (예: 101)
      setPredictError(error instanceof ApiError && error.status === 422 ? AGE_ERROR : error.message),
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      {/* [추가 12/16] 목차: 고르면 그 섹션으로 이동. 메뉴가 닫힐 때 버튼으로 포커스를 돌려주면 화면이 버튼 쪽으로
          되돌아가므로(Radix 기본 동작) onCloseAutoFocus에서 막음 */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="self-end">
            <List aria-hidden="true" />
            목차 보기
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onCloseAutoFocus={(event) => event.preventDefault()}>
          {SECTIONS.map((section, index) =>
            section.afterApply && !preprocessed ? (
              <DropdownMenuItem key={section.id} disabled>
                {String(index + 1).padStart(2, "0")} {section.title} (적용 후)
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem key={section.id} asChild>
                <a href={`#${section.id}`}>
                  {String(index + 1).padStart(2, "0")} {section.title}
                </a>
              </DropdownMenuItem>
            ),
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Ship className="size-6" aria-hidden="true" />
            타이타닉 생존자 예측
          </CardTitle>
          <CardDescription>Titanic · Machine Learning Project</CardDescription>
          <CardAction>
            <Badge variant="secondary">실습 프로젝트 01</Badge>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <Separator />

          <Section index={0}>
            {statsError && <p role="alert" className="text-sm text-destructive">{statsError}</p>}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {/* [수정 12/10] key로 한글 라벨·단위를 찾아 표시 (예전엔 백엔드가 보낸 한글 label을 그대로 씀) */}
              {stats.map((stat) => {
                const listPage = STAT_LIST_PAGES[stat.key];
                const content = (
                  <>
                    <p className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                      {STAT_LABELS[stat.key].label}
                      {listPage && <ChevronRight className="size-4" aria-hidden="true" />}
                    </p>
                    <p className="mt-1 text-2xl font-bold">
                      {stat.value}
                      {STAT_LABELS[stat.key].unit}
                      {listPage && <span className="sr-only"> 명단 보기</span>}
                    </p>
                  </>
                );
                return listPage ? (
                  <Link
                    key={stat.key}
                    href={listPage}
                    className="rounded-lg border p-4 transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    {content}
                  </Link>
                ) : (
                  <div key={stat.key} className="rounded-lg border p-4">
                    {content}
                  </div>
                );
              })}
            </div>
          </Section>

          <Separator />

          {/* [수정 12/16] 피처 엔지니어링 표를 따로 가는 버튼 대신 이 섹션에 바로 넣음 (/titanic/features 페이지는 그대로 있음) */}
          <Section index={1}>
            <FeatureTable onApplied={setPreprocessed} />
          </Section>

          {/* [추가 12/16] 03 전처리 결과: 02에서 전처리를 적용한 뒤에만 보임 */}
          {preprocessed && (
            <>
              <Separator />
              <Section index={2}>
                <PreprocessResultView result={preprocessed} />
              </Section>
            </>
          )}

          <Separator />

          <Section index={3}>
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>알고리즘 성능 비교</CardTitle>
                <CardDescription>정확도 · 5겹 교차검증 평균 ± 표준편차</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {scoresError && <p role="alert" className="text-sm text-destructive">{scoresError}</p>}
                {scores.map((score) => (
                  <div key={score.name} className="flex flex-col gap-2 text-sm">
                    <div className="flex justify-between">
                      <span>{score.name}</span>
                      <span className="font-medium">
                        {score.accuracy.toFixed(2)}%{" "}
                        <span className="font-normal text-muted-foreground">± {score.accuracy_std.toFixed(2)}</span>
                      </span>
                    </div>
                    <Progress value={score.accuracy} aria-label={`${score.name} 정확도`} />
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">
                  평균 차이가 표준편차보다 작은 모델끼리는 우열을 단정할 수 없습니다. 교차검증 점수이며, 실제 테스트 점수는 Kaggle에 제출해야 나옵니다.
                </p>
              </CardContent>
            </Card>
          </Section>

          <Separator />

          <Section index={4}>
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>나의 생존 가능성 예측</CardTitle>
                <CardDescription>내가 타이타닉에 탑승했다면?</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="grid gap-2">
                    <Label htmlFor="titanic-sex">성별</Label>
                    <Select value={sex} onValueChange={setSex}>
                      <SelectTrigger id="titanic-sex" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="female">여성</SelectItem>
                        <SelectItem value="male">남성</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="titanic-age">나이</Label>
                    <Input id="titanic-age" type="number" min={0} max={100} step={1} value={age} onChange={(event) => setAge(event.target.value)} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="titanic-pclass">객실 등급</Label>
                    <Select value={myPclass} onValueChange={setMyPclass}>
                      <SelectTrigger id="titanic-pclass" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1등석</SelectItem>
                        <SelectItem value="2">2등석</SelectItem>
                        <SelectItem value="3">3등석</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button onClick={predict}>생존 예측하기</Button>
                {predictError && <p role="alert" className="text-center text-sm text-destructive">{predictError}</p>}
                {prediction && !predictError && (
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-sm text-muted-foreground">예측 결과</p>
                    {/* [수정 12/10] survived(true/false)를 화면 글자 "생존"/"사망"으로 바꿔 표시 */}
                    <p className={prediction.survived ? "mt-1 text-2xl font-bold text-green-600 dark:text-green-500" : "mt-1 text-2xl font-bold text-destructive"}>
                      {prediction.survived ? "생존" : "사망"} · 생존 확률 {prediction.survival_rate}%
                    </p>
                    {/* [수정 12/16] 비슷한 탑승자 수 대신, 예측에 쓴 학습 모델과 피처를 표시 */}
                    <p className="mt-1 text-xs text-muted-foreground">
                      학습된 모델({prediction.model_name})의 예측 · 객실 등급·성별·나이만 사용
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>타이타닉 사주</CardTitle>
                <CardDescription>만약 {pclass}등석에 탔다면? 성별·나이대가 비슷한 실제 탑승자들의 생존율</CardDescription>
                <CardAction className="flex items-center gap-2">
                  <Label htmlFor="fortune-pclass">객실 등급</Label>
                  <Select value={pclass} onValueChange={setPclass}>
                    <SelectTrigger id="fortune-pclass">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1등석</SelectItem>
                      <SelectItem value="2">2등석</SelectItem>
                      <SelectItem value="3">3등석</SelectItem>
                    </SelectContent>
                  </Select>
                </CardAction>
              </CardHeader>
              <CardContent>
                {fortuneError && <p role="alert" className="text-sm text-destructive">{fortuneError}</p>}
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {fortunes.map((fortune) => (
                    <li key={fortune.name} className="rounded-lg border p-4">
                      <p className="font-medium">{fortune.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {fortune.sex === "male" ? "남" : "여"} · {fortune.age}세
                      </p>
                      <p className="mt-2 text-2xl font-bold">{fortune.survival_rate}%</p>
                      {/* [수정 12/10] survived(true/false)를 화면 글자로 바꿔 표시 */}
                      <p className={fortune.survived ? "font-semibold text-green-600 dark:text-green-500" : "font-semibold text-destructive"}>
                        {fortune.survived ? "생존" : "사망"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        비슷한 탑승자 {fortune.similar_count}명 중 {fortune.similar_survived}명 생존
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </Section>
        </CardContent>
      </Card>
    </div>
  );
}
