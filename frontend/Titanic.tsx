import { useEffect, useState } from "react";
import { Ship } from "lucide-react";
import { api } from "./api";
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
type Stat = { label: string; value: number };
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
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-2xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>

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
                <Select defaultValue="female">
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
                <Input id="titanic-age" type="number" min={0} max={100} defaultValue={25} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="titanic-pclass">객실 등급</Label>
                <Select defaultValue="1">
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
              {/* 예측은 백엔드 연동 후 동작. 그 전까지 버튼 비활성 */}
              <Button disabled>생존 예측하기</Button>
              <p className="text-center text-xs text-muted-foreground">예측 기능은 백엔드 연동 후 사용할 수 있습니다.</p>
              <div className="rounded-lg border p-4 text-center">
                <p className="text-sm text-muted-foreground">예측 결과 예시</p>
                <p className="mt-1 text-2xl font-bold text-green-600 dark:text-green-500">생존</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}
