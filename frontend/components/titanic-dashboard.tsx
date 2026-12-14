"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ship } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

// 백엔드 연동 전이라 아래 숫자는 모두 더미값. 나중에 백엔드(머신러닝 결과) 응답으로 바꿀 자리
const STEPS = ["데이터 탐색", "전처리", "모델 학습", "생존 예측"];
const CURRENT_STEP = 0;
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
// [추가 12/11] "명단" 버튼이 있는 칸과 그 버튼이 가는 명단 페이지 주소 (생존율 칸은 버튼 없음)
const STAT_LIST_PAGES: Partial<Record<StatKey, string>> = {
  train_count: "/titanic/passengers",
  test_count: "/titanic/test-passengers",
  train_survived: "/titanic/survivors",
};
// 타이타닉 사주: 백엔드 GET /titanic/fortune?pclass=1~3 이 돌려주는 회원 한 명의 결과
// 나의 생존 가능성 예측(GET /titanic/predict)도 같은 모양으로 돌려줌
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
const MODELS = [
  { name: "Logistic Regression", accuracy: 79 },
  { name: "Decision Tree", accuracy: 77 },
  { name: "Random Forest", accuracy: 82 },
  { name: "KNN", accuracy: 75 },
];

// 타이타닉 생존자 예측 대시보드 (타이타닉 페이지 히어로 사진 아래)
export function TitanicDashboard() {
  const [stats, setStats] = useState<Stat[]>([]);
  const [statsError, setStatsError] = useState("");
  useEffect(() => {
    api<Stat[]>("/titanic").then(setStats, (error: Error) => setStatsError(error.message));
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
  const [prediction, setPrediction] = useState<Fortune | null>(null);
  const [predictError, setPredictError] = useState("");
  function predict() {
    setPredictError("");
    api<Fortune>(`/titanic/predict?sex=${sex}&age=${age}&pclass=${myPclass}`).then(setPrediction, (error: Error) =>
      // 성별·등급은 목록에서 고르므로 422(잘못된 입력)는 나이 때문
      setPredictError(error instanceof ApiError && error.status === 422 ? "나이는 0~100 사이의 정수로 입력해 주세요." : error.message),
    );
  }

  return (
    <Card className="mx-auto w-full max-w-5xl">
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

        <ol aria-label="진행 단계" className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
          {STEPS.map((step, index) => (
            <li
              key={step}
              aria-current={index === CURRENT_STEP ? "step" : undefined}
              className={index === CURRENT_STEP ? "font-semibold" : "text-muted-foreground"}
            >
              {index + 1}. {step}
            </li>
          ))}
        </ol>

        {statsError && <p role="alert" className="text-sm text-destructive">{statsError}</p>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {/* [수정 12/10] key로 한글 라벨·단위를 찾아 표시 (예전엔 백엔드가 보낸 한글 label을 그대로 씀) */}
          {stats.map((stat) => {
            const listPage = STAT_LIST_PAGES[stat.key];
            return (
              <div key={stat.key} className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">{STAT_LABELS[stat.key].label}</p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-2xl font-bold">
                    {stat.value}
                    {STAT_LABELS[stat.key].unit}
                  </p>
                  {/* [수정 12/11] 학습 데이터·테스트 데이터·학습 데이터 생존자 칸에 명단 페이지(STAT_LIST_PAGES)로 가는 버튼 */}
                  {listPage && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={listPage}>명단</Link>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* [추가 12/14] 피처 엔지니어링 표 페이지(app/titanic/features)로 가는 버튼 */}
        <Button asChild variant="outline" className="self-start">
          <Link href="/titanic/features">피처 엔지니어링</Link>
        </Button>

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>알고리즘 성능 비교</CardTitle>
              <CardDescription>정확도 · 예시 데이터</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {MODELS.map((model) => (
                <div key={model.name} className="flex flex-col gap-2 text-sm">
                  <div className="flex justify-between">
                    <span>{model.name}</span>
                    <span className="font-medium">{model.accuracy}%</span>
                  </div>
                  <Progress value={model.accuracy} aria-label={`${model.name} 정확도`} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>나의 생존 가능성 예측</CardTitle>
              <CardDescription>내가 타이타닉에 탑승했다면?</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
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
              <Button onClick={predict}>생존 예측하기</Button>
              {predictError && <p role="alert" className="text-center text-sm text-destructive">{predictError}</p>}
              {prediction && !predictError && (
                <div className="rounded-lg border p-4 text-center">
                  <p className="text-sm text-muted-foreground">예측 결과</p>
                  {/* [수정 12/10] survived(true/false)를 화면 글자 "생존"/"사망"으로 바꿔 표시 */}
                  <p className={prediction.survived ? "mt-1 text-2xl font-bold text-green-600 dark:text-green-500" : "mt-1 text-2xl font-bold text-destructive"}>
                    {prediction.survived ? "생존" : "사망"} · {prediction.survival_rate}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    비슷한 탑승자 {prediction.similar_count}명 중 {prediction.similar_survived}명 생존
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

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
      </CardContent>
    </Card>
  );
}
