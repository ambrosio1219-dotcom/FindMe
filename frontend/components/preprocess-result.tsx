"use client";

import { useState } from "react";
import { FEATURE_LABELS, SCALE_LABELS, type FeatureColumn, type MeasurementScale } from "@/components/feature-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// [추가 12/16] 03 전처리 결과: 02 섹션의 "전처리 적용"(POST /titanic/preprocess) 응답을 보여 줌
// 요약 4칸(처리 전·후 인원, 선택·제외 피처) · 피처별 분석 척도(펼치기) · 제외한 열 · 채운 값 안내 ·
// 전체 결과/변경된 행만 · 20행씩 페이지. 채우거나 경계값으로 바꾼 칸은 점선 밑줄로 표시
// 아래 타입은 백엔드 Pydantic 모델(backend/titanic/model/processing_model.py의 PreprocessResult)과 같은 모양
type ResultColumn = FeatureColumn | "Survived";
export type PreprocessResult = {
  before_count: number;
  after_count: number;
  columns: ResultColumn[];
  excluded_columns: FeatureColumn[];
  feature_scales: { column: FeatureColumn; measurement_scale: MeasurementScale }[];
  filled_values: { column: FeatureColumn; method: "fill_median" | "fill_mean" | "fill_mode"; value: string }[];
  filled_count: number;
  clipped_count: number;
  rows: { passenger_id: number; values: (string | null)[]; changed_columns: FeatureColumn[] }[];
};

const PAGE_SIZE = 20;
const RESULT_LABELS: Record<ResultColumn, string> = { ...FEATURE_LABELS, Survived: "생존 여부" };
const FILL_LABELS: Record<PreprocessResult["filled_values"][number]["method"], string> = {
  fill_median: "중앙값",
  fill_mean: "평균",
  fill_mode: "최빈값",
};
const SCALE_ORDER: MeasurementScale[] = ["nominal", "ordinal", "interval", "ratio"];

export function PreprocessResultView({ result }: { result: PreprocessResult }) {
  const [changedOnly, setChangedOnly] = useState(false);
  const [page, setPage] = useState(0);

  const rows = changedOnly ? result.rows.filter((row) => row.changed_columns.length > 0) : result.rows;
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1); // 새 결과가 더 짧으면 마지막 페이지로
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const pclass = result.feature_scales.find((scale) => scale.column === "Pclass");
  const scaleGroups = SCALE_ORDER.map((scale) => ({
    scale,
    columns: result.feature_scales.filter((item) => item.measurement_scale === scale).map((item) => FEATURE_LABELS[item.column]),
  })).filter((group) => group.columns.length > 0);
  const stats = [
    { label: "처리 전", value: `${result.before_count}명` },
    { label: "처리 후", value: `${result.after_count}명` },
    { label: "선택 피처", value: `${result.feature_scales.length}개` },
    { label: "제외 피처", value: `${result.excluded_columns.length}개` },
  ];

  function showChangedOnly(next: boolean) {
    setChangedOnly(next);
    setPage(0);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-xl font-bold">{stat.value}</p>
          </div>
        ))}
      </div>

      <details className="rounded-lg border px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">
          피처별 분석 척도{pclass && ` · 객실 등급은 ${SCALE_LABELS[pclass.measurement_scale]}척도로 적용`}
        </summary>
        <dl className="mt-3 grid gap-2">
          {scaleGroups.map((group) => (
            <div key={group.scale} className="grid gap-1 sm:grid-cols-[7rem_1fr]">
              <dt className="font-semibold">
                {SCALE_LABELS[group.scale]} · {group.columns.length}개
              </dt>
              <dd className="text-muted-foreground">{group.columns.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </details>

      {result.excluded_columns.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">제외한 열</span>
          {result.excluded_columns.map((column) => (
            <Badge key={column} variant="secondary">
              {FEATURE_LABELS[column]}({column})
            </Badge>
          ))}
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        채운 결측값 {result.filled_count}건
        {result.filled_values.map((filled) => ` · ${FEATURE_LABELS[filled.column]} ${FILL_LABELS[filled.method]} ${filled.value}`)}
        {result.clipped_count > 0 && ` · 경계값으로 바꾼 이상치 ${result.clipped_count}건`}
        {result.filled_count + result.clipped_count > 0 && " · 바뀐 값은 점선 밑줄로 표시했습니다."}
      </p>

      <div className="flex gap-2">
        <Button size="sm" variant={changedOnly ? "outline" : "default"} aria-pressed={!changedOnly} onClick={() => showChangedOnly(false)}>
          전체 결과
        </Button>
        <Button size="sm" variant={changedOnly ? "default" : "outline"} aria-pressed={changedOnly} onClick={() => showChangedOnly(true)}>
          변경된 행만
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>
          {rows.length}명 · {current + 1} / {pageCount} 페이지
        </p>
        {rows.length > 0 && <p className="text-xs text-muted-foreground">↔ 좌우로 스크롤해 모든 열을 확인하세요.</p>}
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={current === 0} onClick={() => setPage(current - 1)}>
            이전
          </Button>
          <Button size="sm" variant="outline" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>
            다음
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border px-4 py-6 text-center text-sm text-muted-foreground">값이 변경된 행이 없습니다</p>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow>
                {result.columns.map((column) => (
                  <TableHead key={column} className="first:pl-4">
                    {RESULT_LABELS[column]}({column})
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((row) => (
                <TableRow key={row.passenger_id}>
                  {row.values.map((value, index) => {
                    const column = result.columns[index];
                    const changed = row.changed_columns.some((item) => item === column);
                    return (
                      <TableCell key={column} className={column === "Name" ? "min-w-48 whitespace-normal first:pl-4" : "first:pl-4"}>
                        {value === null ? (
                          <span className="text-muted-foreground">결측</span>
                        ) : changed ? (
                          <strong title="전처리로 바뀐 값" className="rounded bg-secondary px-1.5 py-1 underline decoration-dotted">
                            {value}
                          </strong>
                        ) : (
                          value
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        이 결과는 확인용입니다. 04 모델 학습의 성능 비교는 학습 코드의 전처리(파이프라인)로 따로 계산하며 이 결과를 쓰지 않습니다.
      </p>
    </div>
  );
}
