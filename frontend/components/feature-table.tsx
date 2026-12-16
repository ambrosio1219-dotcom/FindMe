"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { api } from "@/lib/api";
import type { PreprocessResult } from "@/components/preprocess-result";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// [추가 12/14] 피처 엔지니어링 표: 백엔드 GET /titanic/features 가 진단한 train.csv 피처 11개를
// 사용 여부(체크박스)·한글(영어) 이름·데이터 타입·측정 척도·결측치·이상치·처리 방법(셀렉트)으로 보여 줌
// [수정 12/16] 타이타닉 페이지의 "02 데이터 진단 및 전처리" 섹션에 바로 들어가도록 카드 틀을 빼고 내용만 그림
//   (/titanic/features 페이지는 이 표를 카드로 감싸서 씀)
// [추가 12/16] 추천 선택, 측정 척도 설정(객실 등급 서열/명목), 전처리 적용(POST /titanic/preprocess).
//   적용하면 이 섹션은 고른 규칙 한 줄 요약과 "규칙 수정" 버튼으로 접히고, 결과는 onApplied로 넘겨 03 섹션이 그림
// 아래 타입은 백엔드 Pydantic 모델(backend/titanic/model/processing_model.py의 FeatureDiagnosis)과 같은 모양
export type FeatureColumn = "PassengerId" | "Pclass" | "Name" | "Sex" | "Age" | "SibSp" | "Parch" | "Ticket" | "Fare" | "Cabin" | "Embarked";
export type MeasurementScale = "nominal" | "ordinal" | "interval" | "ratio";
type MissingHandling = "keep" | "fill_median" | "fill_mean" | "fill_mode" | "drop_rows";
type OutlierHandling = "keep" | "clip" | "drop_rows";
type PclassScale = "ordinal" | "nominal";
type Feature = {
  column: FeatureColumn;
  data_type: "integer" | "decimal" | "text";
  measurement_scale: MeasurementScale;
  missing_count: number;
  missing_rate: number;
  outlier_count: number | null;
  outlier_low: number | null; // [추가 12/16] 이상치 경계 (이 값 미만)
  outlier_high: number | null; // [추가 12/16] 이상치 경계 (이 값 초과)
  missing_options: MissingHandling[];
  outlier_options: OutlierHandling[];
  recommended: boolean; // [추가 12/16] "추천 선택"에 들어가는 피처인지
};
// [추가 12/16] 전처리 적용 요청: 백엔드 PreprocessRequest와 같은 모양
type PreprocessRequest = {
  excluded_columns: FeatureColumn[];
  pclass_scale: PclassScale;
  missing_choices: { column: FeatureColumn; method: MissingHandling }[];
  outlier_choices: { column: FeatureColumn; method: OutlierHandling }[];
};

// 백엔드는 영어 값만 보냄. 화면 글자는 아래 표에서 찾아 붙인다 (피처 한글 이름은 passenger-table.tsx 머리글과 같은 말)
export const FEATURE_LABELS: Record<FeatureColumn, string> = {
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
export const SCALE_LABELS: Record<MeasurementScale, string> = { nominal: "명목", ordinal: "서열", interval: "등간", ratio: "비율" };
// [추가 12/16] 측정 척도 옆에 작게 붙이는 분류: 명목·서열 = 범주형, 등간·비율 = 수치형
const SCALE_KINDS: Record<MeasurementScale, string> = { nominal: "범주형", ordinal: "범주형", interval: "수치형", ratio: "수치형" };
const HANDLING_LABELS: Record<MissingHandling | OutlierHandling, string> = {
  keep: "유지",
  fill_median: "중앙값으로 채우기",
  fill_mean: "평균으로 채우기",
  fill_mode: "최빈값으로 채우기",
  drop_rows: "행 삭제",
  clip: "경계값으로 바꾸기",
};
// [추가 12/16] 측정 척도 설정 대화상자의 설명 (스티븐스의 네 가지 척도)
const SCALE_GUIDE: { scale: MeasurementScale; english: string; text: string }[] = [
  { scale: "nominal", english: "Nominal", text: "순서 없이 구분만 합니다. 승객 번호는 숫자지만 식별자라서 명목입니다." },
  { scale: "ordinal", english: "Ordinal", text: "순서는 있지만 간격이 같다고 보지 않습니다. 1·2등석 차이와 2·3등석 차이가 같다는 보장이 없습니다." },
  { scale: "interval", english: "Interval", text: "간격은 같지만 0이 '없음'을 뜻하지 않습니다. 예: 섭씨 온도." },
  { scale: "ratio", english: "Ratio", text: "0이 '없음'을 뜻해서 몇 배인지 비교할 수 있습니다. 예: 운임 20은 운임 10의 두 배." },
];
const PCLASS_SCALE_OPTIONS: { value: PclassScale; label: string; description: string }[] = [
  { value: "ordinal", label: "서열 · 등급 순서 반영", description: "1등석부터 3등석까지 등급 순서에 따라 생존율이 달라지는지 살펴봅니다." },
  { value: "nominal", label: "명목 · 그룹만 구분", description: "1·2·3등석을 순서 없는 세 그룹으로 보고 그룹 사이의 차이만 살펴봅니다." },
];

// 처리 방법 셀렉트 하나 (결측치용·이상치용 두 번 씀). 첫 번째 후보(유지)가 기본값
function HandlingSelect<T extends MissingHandling | OutlierHandling>({ kind, feature, options, value, onChange }: {
  kind: string;
  feature: string;
  options: T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-xs text-muted-foreground">{kind}</span>
      <Select
        value={value}
        onValueChange={(next) => {
          const option = options.find((item) => item === next);
          if (option) onChange(option);
        }}
      >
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

// [추가 12/16] 측정 척도 설정 대화상자: 척도 설명 + 객실 등급을 서열/명목 중 무엇으로 볼지. "확인"을 눌러야 반영
function ScaleSettingsDialog({ value, onChange }: { value: PclassScale; onChange: (value: PclassScale) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const description = PCLASS_SCALE_OPTIONS.find((option) => option.value === draft)?.description;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(value); // 열 때마다 지금 값에서 시작 (취소하면 버려짐)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="bg-background">
          <SlidersHorizontal aria-hidden="true" />
          측정 척도 설정
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>측정 척도 설정</DialogTitle>
          <DialogDescription>스티븐스의 네 가지 척도 · 명–서–등–비 (NOIR)</DialogDescription>
        </DialogHeader>
        <dl className="divide-y text-sm">
          {SCALE_GUIDE.map((guide) => (
            <div key={guide.scale} className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]">
              <dt className="font-semibold">
                {SCALE_LABELS[guide.scale]} ({guide.english}) <span className="text-xs font-normal text-muted-foreground">{SCALE_KINDS[guide.scale]}</span>
              </dt>
              <dd className="text-muted-foreground">{guide.text}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-2 rounded-lg border p-4">
          <Label htmlFor="pclass-scale">객실 등급(Pclass)을 어떻게 비교할까요?</Label>
          <Select
            value={draft}
            onValueChange={(next) => {
              const option = PCLASS_SCALE_OPTIONS.find((item) => item.value === next);
              if (option) setDraft(option.value);
            }}
          >
            <SelectTrigger id="pclass-scale" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PCLASS_SCALE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <p className="text-xs text-muted-foreground">원본 값은 바뀌지 않습니다. 전처리를 적용하면 고른 척도가 결과에 반영됩니다.</p>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">취소</Button>
          </DialogClose>
          <Button
            onClick={() => {
              onChange(draft);
              setOpen(false);
            }}
          >
            확인
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// [추가 12/16] 적용한 규칙 한 줄 요약 (예: "피처 4개 제외 · 나이 결측 → 중앙값으로 채우기", 고른 게 없으면 "모든 피처 유지")
function summarize(request: PreprocessRequest) {
  const parts = [
    ...(request.excluded_columns.length > 0 ? [`피처 ${request.excluded_columns.length}개 제외`] : []),
    ...request.missing_choices.map((choice) => `${FEATURE_LABELS[choice.column]} 결측 → ${HANDLING_LABELS[choice.method]}`),
    ...request.outlier_choices.map((choice) => `${FEATURE_LABELS[choice.column]} 이상치 → ${HANDLING_LABELS[choice.method]}`),
    ...(request.pclass_scale === "nominal" ? ["객실 등급 → 명목척도"] : []),
  ];
  return parts.length > 0 ? parts.join(" · ") : "모든 피처 유지";
}

// onApplied가 있을 때만 "전처리 적용" 버튼이 보임 (/titanic/features 페이지는 진단 표만 보여 줌)
export function FeatureTable({ onApplied }: { onApplied?: (result: PreprocessResult) => void }) {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Feature[]>("/titanic/features").then(setFeatures, (error: Error) => setError(error.message));
  }, []);

  // 체크를 끈(사용 안 하는) 피처 목록. 처음엔 모두 사용
  const [excluded, setExcluded] = useState<FeatureColumn[]>([]);
  // 피처별로 고른 처리 방법. 아직 안 골랐으면 첫 번째 후보(유지)를 보여 줌
  const [missingChoices, setMissingChoices] = useState<Partial<Record<FeatureColumn, MissingHandling>>>({});
  const [outlierChoices, setOutlierChoices] = useState<Partial<Record<FeatureColumn, OutlierHandling>>>({});
  // [추가 12/16] 객실 등급 측정 척도(측정 척도 설정 대화상자), 제외한 피처 숨기기, 전처리 적용 상태
  const [pclassScale, setPclassScale] = useState<PclassScale>("ordinal");
  const [hideExcluded, setHideExcluded] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [appliedSummary, setAppliedSummary] = useState<string | null>(null); // null이 아니면 섹션을 요약 한 줄로 접음

  function toggle(column: FeatureColumn, used: boolean) {
    setExcluded((prev) => (used ? prev.filter((item) => item !== column) : [...prev, column]));
  }

  // 제외하지 않은 피처 중 "유지"가 아닌 처리 방법만 보냄
  function apply() {
    const request: PreprocessRequest = {
      excluded_columns: excluded,
      pclass_scale: pclassScale,
      missing_choices: features.flatMap((feature) => {
        const method = missingChoices[feature.column];
        return method && method !== "keep" && !excluded.includes(feature.column) ? [{ column: feature.column, method }] : [];
      }),
      outlier_choices: features.flatMap((feature) => {
        const method = outlierChoices[feature.column];
        return method && method !== "keep" && !excluded.includes(feature.column) ? [{ column: feature.column, method }] : [];
      }),
    };
    setApplying(true);
    setApplyError("");
    api<PreprocessResult>("/titanic/preprocess", request)
      .then(
        (result) => {
          onApplied?.(result);
          setAppliedSummary(summarize(request));
        },
        (error: Error) => setApplyError(error.message),
      )
      .finally(() => setApplying(false));
  }

  if (appliedSummary !== null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm">
        <p className="font-medium">{appliedSummary}</p>
        <Button variant="outline" size="sm" onClick={() => setAppliedSummary(null)}>
          규칙 수정
        </Button>
      </div>
    );
  }

  const shown = hideExcluded ? features.filter((feature) => !excluded.includes(feature.column)) : features;
  const notRecommended = features.filter((feature) => !feature.recommended).map((feature) => FEATURE_LABELS[feature.column]);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        train.csv 전체를 진단합니다. 이상치 후보는 실수 열(나이·운임)에서 결측을 뺀 값 중 Q1 − 1.5 × IQR 미만 또는 Q3 + 1.5 × IQR
        초과인 값이고, 나머지 열은 —로 표시합니다. IQR은 3사분위수와 1사분위수의 차이입니다.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted px-4 py-3 text-sm">
        <div>
          <p className="font-semibold">측정 척도 · 명–서–등–비 (NOIR)</p>
          <p className="mt-1 text-muted-foreground">
            객실 등급은 분석 목적에 따라 순서를 반영(서열)하거나 그룹만 구분(명목)할 수 있습니다. 지금은 {SCALE_LABELS[pclassScale]}척도로 봅니다.
          </p>
        </div>
        <ScaleSettingsDialog value={pclassScale} onChange={setPclassScale} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground">
          피처 {features.length}개 · <span className="font-semibold text-foreground">사용 {features.length - excluded.length}개</span> · 제외{" "}
          {excluded.length}개 · 정답 열 Survived는 표에서 뺌
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={excluded.length === 0} onClick={() => setExcluded([])}>
            전체 선택
          </Button>
          {/* [추가 12/16] 추천 선택: 백엔드가 recommended=false로 표시한 피처만 끔 */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExcluded(features.filter((feature) => !feature.recommended).map((feature) => feature.column))}
          >
            추천 선택
          </Button>
          <div className="ml-1 flex items-center gap-2">
            <Checkbox id="hide-excluded" checked={hideExcluded} onCheckedChange={(checked) => setHideExcluded(checked === true)} />
            <Label htmlFor="hide-excluded">제외한 피처 숨기기</Label>
          </div>
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-4">사용</TableHead>
              <TableHead>피처</TableHead>
              <TableHead>자료형</TableHead>
              <TableHead>측정 척도</TableHead>
              <TableHead>결측 건수·비율</TableHead>
              <TableHead>이상치 후보</TableHead>
              <TableHead>처리 방법</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((feature) => {
              const label = FEATURE_LABELS[feature.column];
              const used = !excluded.includes(feature.column);
              const hasOptions = feature.missing_options.length > 0 || feature.outlier_options.length > 0;
              return (
                <TableRow key={feature.column} className={used ? undefined : "text-muted-foreground"}>
                  <TableCell className="pl-4">
                    <Checkbox checked={used} onCheckedChange={(checked) => toggle(feature.column, checked === true)} aria-label={`${label} 사용`} />
                  </TableCell>
                  <TableCell className="font-medium">
                    {label} <span className="font-normal text-muted-foreground">({feature.column})</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{DATA_TYPE_LABELS[feature.data_type]}</TableCell>
                  <TableCell>
                    {SCALE_LABELS[feature.measurement_scale]}{" "}
                    <span className="text-xs text-muted-foreground">{SCALE_KINDS[feature.measurement_scale]}</span>
                  </TableCell>
                  <TableCell>
                    {feature.missing_count}건 · {feature.missing_rate}%
                  </TableCell>
                  {/* null = 이상치를 계산하지 않는 열 (실수 열 Age·Fare만 계산). [추가 12/16] 아래에 경계값 */}
                  <TableCell>
                    {feature.outlier_count === null ? (
                      "—"
                    ) : (
                      <>
                        {feature.outlier_count}건
                        {feature.outlier_low !== null && feature.outlier_high !== null && (
                          <span className="block text-xs text-muted-foreground">
                            {feature.outlier_low} 미만 · {feature.outlier_high} 초과
                          </span>
                        )}
                      </>
                    )}
                  </TableCell>
                  <TableCell>
                    {!used ? (
                      "제외"
                    ) : hasOptions ? (
                      <div className="flex flex-col gap-2">
                        {feature.missing_options.length > 0 && (
                          <HandlingSelect
                            kind="결측치"
                            feature={label}
                            options={feature.missing_options}
                            value={missingChoices[feature.column] ?? feature.missing_options[0]}
                            onChange={(value) => setMissingChoices((prev) => ({ ...prev, [feature.column]: value }))}
                          />
                        )}
                        {feature.outlier_options.length > 0 && (
                          <HandlingSelect
                            kind="이상치"
                            feature={label}
                            options={feature.outlier_options}
                            value={outlierChoices[feature.column] ?? feature.outlier_options[0]}
                            onChange={(value) => setOutlierChoices((prev) => ({ ...prev, [feature.column]: value }))}
                          />
                        )}
                      </div>
                    ) : (
                      "유지"
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        추천 선택은 {notRecommended.join(", ")}을(를) 제외합니다. 체크를 해제한 피처는 전처리 결과 표에서 빠지고, 원본은 바뀌지 않습니다.
      </p>
      {onApplied && (
        <div className="flex flex-col items-end gap-2">
          {applyError && <p role="alert" className="text-sm text-destructive">{applyError}</p>}
          <Button onClick={apply} disabled={applying || features.length === 0}>
            {applying ? "적용 중…" : "전처리 적용"}
          </Button>
        </div>
      )}
    </div>
  );
}
