"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// [추가 12/14] 피처 엔지니어링 표: 백엔드 GET /titanic/features 가 진단한 train.csv 피처 11개를
// 사용 여부(체크박스)·한글(영어) 이름·데이터 타입·측정 척도·결측치·이상치·처리 방법(셀렉트)으로 보여 줌
// 아래 타입은 백엔드 Pydantic 모델(backend/titanic/model/titanic_model.py의 FeatureDiagnosis)과 같은 모양
type FeatureColumn = "PassengerId" | "Pclass" | "Name" | "Sex" | "Age" | "SibSp" | "Parch" | "Ticket" | "Fare" | "Cabin" | "Embarked";
type MissingHandling = "keep" | "fill_median" | "fill_mean" | "fill_mode" | "drop_rows";
type OutlierHandling = "keep" | "clip" | "drop_rows";
type Feature = {
  column: FeatureColumn;
  data_type: "integer" | "decimal" | "text";
  measurement_scale: "nominal" | "ordinal" | "interval" | "ratio";
  missing_count: number;
  missing_rate: number;
  outlier_count: number | null;
  missing_options: MissingHandling[];
  outlier_options: OutlierHandling[];
};

// 백엔드는 영어 값만 보냄. 화면 글자는 아래 표에서 찾아 붙인다 (피처 한글 이름은 passenger-table.tsx 머리글과 같은 말)
const FEATURE_LABELS: Record<FeatureColumn, string> = {
  PassengerId: "승객 번호",
  Pclass: "객실 등급",
  Name: "이름",
  Sex: "성별",
  Age: "나이",
  SibSp: "형제·배우자 수",
  Parch: "부모·자녀 수",
  Ticket: "티켓 번호",
  Fare: "운임",
  Cabin: "객실 번호",
  Embarked: "승선 항구",
};
const DATA_TYPE_LABELS: Record<Feature["data_type"], string> = { integer: "정수", decimal: "실수", text: "문자" };
const SCALE_LABELS: Record<Feature["measurement_scale"], string> = { nominal: "명목", ordinal: "서열", interval: "등간", ratio: "비율" };
const HANDLING_LABELS: Record<MissingHandling | OutlierHandling, string> = {
  keep: "유지",
  fill_median: "중앙값으로 채우기",
  fill_mean: "평균으로 채우기",
  fill_mode: "최빈값으로 채우기",
  drop_rows: "행 삭제",
  clip: "경계값으로 바꾸기",
};

// 처리 방법 셀렉트 하나 (결측치용·이상치용 두 번 씀). 첫 번째 후보(유지)가 기본값
function HandlingSelect({ kind, feature, options, value, disabled, onChange }: {
  kind: string;
  feature: string;
  options: (MissingHandling | OutlierHandling)[];
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-xs text-muted-foreground">{kind}</span>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger size="sm" className="w-40" aria-label={`${feature} ${kind} 처리 방법`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {HANDLING_LABELS[option]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function FeatureTable() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Feature[]>("/titanic/features").then(setFeatures, (error: Error) => setError(error.message));
  }, []);

  // 체크를 끈(사용 안 하는) 피처 목록. 처음엔 모두 사용
  const [excluded, setExcluded] = useState<FeatureColumn[]>([]);
  // 피처별로 고른 처리 방법. 아직 안 골랐으면 첫 번째 후보(유지)를 보여 줌
  const [missingChoices, setMissingChoices] = useState<Partial<Record<FeatureColumn, string>>>({});
  const [outlierChoices, setOutlierChoices] = useState<Partial<Record<FeatureColumn, string>>>({});

  function toggle(column: FeatureColumn, used: boolean) {
    setExcluded((prev) => (used ? prev.filter((item) => item !== column) : [...prev, column]));
  }

  return (
    <Card className="mx-auto w-full max-w-5xl">
      <CardHeader>
        <CardTitle className="text-xl">피처 엔지니어링</CardTitle>
        <CardDescription>
          train.csv 피처 {features.length}개 · 사용 {features.length - excluded.length}개 · 제외 {excluded.length}개 (정답 열 Survived는 표에서 뺌)
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>사용</TableHead>
              <TableHead>피처</TableHead>
              <TableHead>데이터 타입</TableHead>
              <TableHead>측정 척도</TableHead>
              <TableHead>결측치</TableHead>
              <TableHead>이상치</TableHead>
              <TableHead>처리 방법</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {features.map((feature) => {
              const label = FEATURE_LABELS[feature.column];
              const used = !excluded.includes(feature.column);
              const hasOptions = feature.missing_options.length > 0 || feature.outlier_options.length > 0;
              return (
                <TableRow key={feature.column} className={used ? undefined : "text-muted-foreground"}>
                  <TableCell>
                    <Checkbox checked={used} onCheckedChange={(checked) => toggle(feature.column, checked === true)} aria-label={`${label} 사용`} />
                  </TableCell>
                  <TableCell className="font-medium">
                    {label} <span className="font-normal text-muted-foreground">({feature.column})</span>
                  </TableCell>
                  <TableCell>{DATA_TYPE_LABELS[feature.data_type]}</TableCell>
                  <TableCell>{SCALE_LABELS[feature.measurement_scale]}</TableCell>
                  <TableCell>{feature.missing_count ? `${feature.missing_count}건 (${feature.missing_rate}%)` : "없음"}</TableCell>
                  {/* null = 이상치를 계산하지 않는 열 (실수 열 Age·Fare만 계산) */}
                  <TableCell>{feature.outlier_count === null ? "-" : feature.outlier_count ? `${feature.outlier_count}건` : "없음"}</TableCell>
                  <TableCell>
                    {hasOptions ? (
                      <div className="flex flex-col gap-2">
                        {feature.missing_options.length > 0 && (
                          <HandlingSelect
                            kind="결측치"
                            feature={label}
                            options={feature.missing_options}
                            value={missingChoices[feature.column] ?? feature.missing_options[0]}
                            disabled={!used}
                            onChange={(value) => setMissingChoices((prev) => ({ ...prev, [feature.column]: value }))}
                          />
                        )}
                        {feature.outlier_options.length > 0 && (
                          <HandlingSelect
                            kind="이상치"
                            feature={label}
                            options={feature.outlier_options}
                            value={outlierChoices[feature.column] ?? feature.outlier_options[0]}
                            disabled={!used}
                            onChange={(value) => setOutlierChoices((prev) => ({ ...prev, [feature.column]: value }))}
                          />
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="text-xs text-muted-foreground">
          이상치: Q1 − 1.5×IQR보다 작거나 Q3 + 1.5×IQR보다 큰 값 (IQR = Q3 − Q1). 실수 열(Age·Fare)만 계산하고 나머지는 -로 표시
        </p>
      </CardContent>
    </Card>
  );
}
