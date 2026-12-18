"use client";

// 교수님 simulation-form.tsx(58bb0bb)와 같다(슬라이더 직접 입력·검증, 배분 결과 표)
// [교수님 코드와 다른 곳 12/18] 배분 기준(교수님 로그 회귀 / A 검거율 보완 / B 선형 회귀)을 고르고, 결과 표 아래에 검증 3개를 보여 준다
// (우리 페이지는 서버 컴포넌트라 결과 상태는 seoul-simulation.tsx가 들고 있다)
import { useState } from "react";
import { RotateCcw, Send, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";

type AllocationStrategy = "equal" | "proportional" | "weighted" | "greedy" | "integer_programming" | "genetic";
type AllocationObjective = "log_regression" | "arrest_gap" | "linear_regression";
type SliderName = "total" | "minimum" | "maximum";

export interface DistrictAllocation {
  district: string;
  current_cctv: number;
  added_cctv: number;
  current_arrest_rate: number;
  expected_arrest_rate: number;
}

export interface AllocationResult {
  year: number;
  total: number;
  minimum: number;
  maximum: number;
  strategy: AllocationStrategy;
  current_arrest_rate: number;
  expected_arrest_rate: number;
  districts: DistrictAllocation[];
  objective: AllocationObjective;
  checks: { name: "budget" | "constraint" | "fairness"; passed: boolean; message: string }[];
}

const DEFAULT_YEAR = 2027;
const DEFAULT_STRATEGY: AllocationStrategy = "integer_programming";
const DEFAULT_OBJECTIVE: AllocationObjective = "log_regression";
const DEFAULT_SLIDERS: Record<SliderName, number> = { total: 1000, minimum: 10, maximum: 150 };

const sliders: { name: SliderName; label: string; min: number; max: number; step: number }[] = [
  { name: "total", label: "신규 설치 목표(대)", min: 1, max: 5000, step: 1 },
  { name: "minimum", label: "자치구별 최소(대)", min: 1, max: 200, step: 1 },
  { name: "maximum", label: "자치구별 최대(대)", min: 1, max: 200, step: 1 },
];

const strategies: { value: AllocationStrategy; label: string }[] = [
  { value: "equal", label: "균등 배분" },
  { value: "proportional", label: "비례 배분" },
  { value: "weighted", label: "가중치 배분" },
  { value: "greedy", label: "탐욕 알고리즘" },
  { value: "integer_programming", label: "정수계획법" },
  { value: "genetic", label: "유전 알고리즘" },
];

// 백엔드 AnalysisService.gain의 배분 기준. 탐욕·정수계획법·유전 알고리즘이 이 효과의 합을 최대화한다
const objectives: { value: AllocationObjective; label: string }[] = [
  { value: "log_regression", label: "로그 회귀 (교수님)" },
  { value: "arrest_gap", label: "검거율 보완 (A)" },
  { value: "linear_regression", label: "선형 회귀 (B)" },
];

const checkLabels: Record<AllocationResult["checks"][number]["name"], string> = {
  budget: "총량 검증",
  constraint: "지역별 제약 검증",
  fairness: "형평성 검증",
};

const strategyLabel = (value: AllocationStrategy) => strategies.find(item => item.value === value)?.label ?? value;
const objectiveLabel = (value: AllocationObjective) => objectives.find(item => item.value === value)?.label ?? value;

const toInputs = (values: Record<SliderName, number>) =>
  ({ total: String(values.total), minimum: String(values.minimum), maximum: String(values.maximum) });

// 직접 입력값은 1 이상, 슬라이더 최댓값 이하의 정수만 허용한다
const isValidInput = (text: string, min: number, max: number) => {
  const value = Number(text);
  return text.trim() !== "" && Number.isInteger(value) && value >= min && value <= max;
};

export function SimulationForm({ result, onResult }: {
  result: AllocationResult | null;
  onResult: (result: AllocationResult) => void;
}) {
  const [values, setValues] = useState(DEFAULT_SLIDERS);
  const [inputs, setInputs] = useState(() => toInputs(DEFAULT_SLIDERS));
  const [strategy, setStrategy] = useState<AllocationStrategy>(DEFAULT_STRATEGY);
  const [objective, setObjective] = useState<AllocationObjective>(DEFAULT_OBJECTIVE);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const clearMessage = () => {
    setMessage("");
    setFailed(false);
  };

  return (
    <form
      aria-label="CCTV 배분 조건"
      className="mb-5 space-y-4 rounded-2xl border bg-muted p-4 text-sm break-keep sm:p-5"
      onChange={clearMessage}
      onReset={() => {
        setValues(DEFAULT_SLIDERS);
        setInputs(toInputs(DEFAULT_SLIDERS));
        setStrategy(DEFAULT_STRATEGY);
        setObjective(DEFAULT_OBJECTIVE);
        clearMessage();
      }}
      onSubmit={async event => {
        event.preventDefault();
        const year = Number(new FormData(event.currentTarget).get("year"));
        setPending(true);
        clearMessage();
        try {
          const next = await api<AllocationResult>("/seoul/allocation", { year, ...values, strategy, objective });
          if (!Array.isArray(next?.districts)) throw new Error("배분 결과를 확인하지 못했습니다.");
          onResult(next);
        } catch (error) {
          setFailed(true);
          setMessage(error instanceof Error ? error.message : "요청을 처리하지 못했습니다.");
        } finally {
          setPending(false);
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <SlidersHorizontal aria-hidden className="size-4" />시뮬레이션 설정
        </h3>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs">입력 예시</span>
        <div className="ml-auto flex gap-2">
          <Button type="reset" size="sm" variant="outline" disabled={pending}><RotateCcw aria-hidden />초기화</Button>
          <Button type="submit" size="sm" disabled={pending}><Send aria-hidden />{pending ? "전송 중" : "전송"}</Button>
        </div>
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[6rem_repeat(3,minmax(0,1fr))_11rem_12rem]">
        <div className="space-y-2">
          <Label htmlFor="allocation-year">배분 연도</Label>
          <Input id="allocation-year" type="number" inputMode="numeric" name="year" defaultValue={DEFAULT_YEAR} min={1} max={9999} required />
        </div>
        {sliders.map(({ name, label, min, max, step }) => {
          const invalid = !isValidInput(inputs[name], min, max);
          return (
            <div key={name} className="space-y-2">
              <Label htmlFor={`allocation-${name}`}>{label}</Label>
              <div className="flex h-9 items-center">
                <Slider
                  aria-label={label}
                  value={[values[name]]}
                  min={min}
                  max={max}
                  step={step}
                  onValueChange={([value]) => {
                    setValues(current => ({ ...current, [name]: value }));
                    setInputs(current => ({ ...current, [name]: String(value) }));
                    clearMessage();
                  }}
                />
              </div>
              <Input
                id={`allocation-${name}`}
                type="number"
                inputMode="numeric"
                value={inputs[name]}
                min={min}
                max={max}
                step={step}
                required
                aria-invalid={invalid}
                aria-describedby={invalid ? `allocation-${name}-error` : undefined}
                className="h-8 tabular-nums"
                onChange={event => {
                  const text = event.target.value;
                  setInputs(current => ({ ...current, [name]: text }));
                  if (isValidInput(text, min, max)) setValues(current => ({ ...current, [name]: Number(text) }));
                }}
              />
              {invalid && (
                <p id={`allocation-${name}-error`} className="text-xs text-destructive">
                  {min}~{max.toLocaleString("ko-KR")} 사이의 정수를 입력하세요.
                </p>
              )}
            </div>
          );
        })}
        <div className="space-y-2">
          <Label htmlFor="allocation-strategy">배분 전략</Label>
          <Select value={strategy} onValueChange={value => {
            const next = strategies.find(item => item.value === value);
            if (next) setStrategy(next.value);
            clearMessage();
          }}>
            <SelectTrigger id="allocation-strategy" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {strategies.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="allocation-objective">배분 기준</Label>
          <Select value={objective} onValueChange={value => {
            const next = objectives.find(item => item.value === value);
            if (next) setObjective(next.value);
            clearMessage();
          }}>
            <SelectTrigger id="allocation-objective" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {objectives.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        서울 25개 구 · 전송하면 예상 검거율이 가장 높아지도록 구별 신규 CCTV를 배분해 아래 표와 지도에 표시합니다.
        검거율 효과는 인구 1천 명당 CCTV와 검거율의 로그 회귀로 가정한 실습용 추정치입니다.
        배분 기준은 탐욕·정수계획법·유전 알고리즘에 쓰이며(A 검거율이 낮은 구 우선, B 선형 회귀), 예상 검거율은 늘 로그 회귀로 계산합니다.
      </p>
      <p role={failed ? "alert" : "status"} className={`rounded-2xl bg-card p-3 empty:hidden ${failed ? "text-destructive" : ""}`}>{message}</p>
      {result && !failed && <AllocationTable result={result} />}
    </form>
  );
}

const formatRate = (value: number) => `${value.toFixed(2)}%`;

function AllocationTable({ result }: { result: AllocationResult }) {
  const districts = [...result.districts].sort((a, b) => b.added_cctv - a.added_cctv);
  const change = result.expected_arrest_rate - result.current_arrest_rate;

  return (
    <section aria-label="구별 배분 결과" className="space-y-3 rounded-2xl bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-semibold">
          {result.year}년 · {strategyLabel(result.strategy)} · {objectiveLabel(result.objective)} · {result.total.toLocaleString("ko-KR")}대 (구별 {result.minimum}~{result.maximum}대)
        </h4>
        <p className="tabular-nums">
          서울 예상 검거율 {formatRate(result.current_arrest_rate)} → <strong>{formatRate(result.expected_arrest_rate)}</strong>
          <span className="ml-1 text-muted-foreground">(+{change.toFixed(2)}%p)</span>
        </p>
      </div>
      <div className="max-h-96 overflow-y-auto rounded-2xl border">
        <Table>
          <TableHeader className="sticky top-0 bg-secondary">
            <TableRow>
              {["순위", "자치구", "현재 CCTV", "신규 배분", "예상 검거율"].map(label => <TableHead key={label}>{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {districts.map((item, index) => (
              <TableRow key={item.district}>
                <TableCell className="tabular-nums">{index + 1}</TableCell>
                <TableCell>{item.district}</TableCell>
                <TableCell className="tabular-nums">{item.current_cctv.toLocaleString("ko-KR")}대</TableCell>
                <TableCell className="font-semibold tabular-nums">+{item.added_cctv.toLocaleString("ko-KR")}대</TableCell>
                <TableCell className="tabular-nums">{formatRate(item.current_arrest_rate)} → {formatRate(item.expected_arrest_rate)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="space-y-1 text-xs text-muted-foreground">
        {result.checks.map(check => (
          <li key={check.name} className={check.passed ? undefined : "text-destructive"}>
            {check.passed ? "통과" : "미충족"} · {checkLabels[check.name]} · {check.message}
          </li>
        ))}
      </ul>
    </section>
  );
}