"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// [추가 12/17] 서울 CCTV 05 자치구별 지표 표: 백엔드 GET /seoul/indicators 결과를 치안 수요 점수 순위대로 보여 줌
// 아래 타입은 백엔드 Pydantic 모델(backend/launcher/seoul/model/indicator_response_model.py)과 같은 모양
type ScoreName = "crime_rate_score" | "cctv_shortage_score" | "population_score" | "arrest_gap_score";
type DistrictIndicator = {
  rank: number;
  district: string;
  cctv_count: number;
  crime_count: number;
  arrest_count: number;
  population: number;
  cctv_per_1000: number;
  crime_per_10000: number;
  arrest_rate: number;
  crime_rate_score: number;
  cctv_shortage_score: number;
  population_score: number;
  arrest_gap_score: number;
  need_score: number;
};
type IndicatorResult = {
  cctv_year: number;
  crime_year: number;
  population_year: number;
  weights: Record<ScoreName, number>;
  districts: DistrictIndicator[];
};

// 백엔드는 영어 키만 보냄. 화면 글자는 여기서 붙인다
const SCORE_LABELS: Record<ScoreName, string> = {
  crime_rate_score: "인구 대비 발생률",
  cctv_shortage_score: "CCTV 부족도",
  population_score: "인구수",
  arrest_gap_score: "검거율 보완 필요도",
};

const count = (value: number) => value.toLocaleString("ko-KR");
const decimal = (value: number, digits: number) => value.toFixed(digits);

export function SeoulIndicatorTable() {
  const [result, setResult] = useState<IndicatorResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<IndicatorResult>("/seoul/indicators").then(setResult, (error: Error) => setError(error.message));
  }, []);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!result) return <p className="text-sm text-muted-foreground">불러오는 중…</p>;

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">CCTV {result.cctv_year}년</Badge>
        <Badge variant="secondary">범죄 {result.crime_year}년</Badge>
        <Badge variant="secondary">인구 {result.population_year}년</Badge>
      </div>
      <p className="text-muted-foreground">
        치안 수요 점수 = {(Object.keys(SCORE_LABELS) as ScoreName[])
          .map((name) => `${SCORE_LABELS[name]} ${Math.round(result.weights[name] * 100)}%`)
          .join(" + ")}
        . 각 지표를 25개 구 중 최솟값 0, 최댓값 1로 맞추고, CCTV 밀도와 검거율은 낮을수록 점수가 높습니다. 점수가 클수록 먼저 배분할 구입니다.
      </p>

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-4">순위</TableHead>
              <TableHead>자치구</TableHead>
              <TableHead className="text-right">CCTV (대)</TableHead>
              <TableHead className="text-right">범죄 발생 (건)</TableHead>
              <TableHead className="text-right">검거 (건)</TableHead>
              <TableHead className="text-right">인구 (명)</TableHead>
              <TableHead className="text-right">CCTV 밀도<br />(1천 명당)</TableHead>
              <TableHead className="text-right">발생률<br />(1만 명당)</TableHead>
              <TableHead className="text-right">검거율 (%)</TableHead>
              <TableHead className="pr-4 text-right">수요 점수</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.districts.map((row) => (
              <TableRow key={row.district}>
                <TableCell className="pl-4">{row.rank}</TableCell>
                <TableCell className="font-medium">{row.district}</TableCell>
                <TableCell className="text-right tabular-nums">{count(row.cctv_count)}</TableCell>
                <TableCell className="text-right tabular-nums">{count(row.crime_count)}</TableCell>
                <TableCell className="text-right tabular-nums">{count(row.arrest_count)}</TableCell>
                <TableCell className="text-right tabular-nums">{count(row.population)}</TableCell>
                <TableCell className="text-right tabular-nums">{decimal(row.cctv_per_1000, 2)}</TableCell>
                <TableCell className="text-right tabular-nums">{decimal(row.crime_per_10000, 2)}</TableCell>
                <TableCell className="text-right tabular-nums">{decimal(row.arrest_rate, 2)}</TableCell>
                <TableCell className="pr-4 text-right font-semibold tabular-nums">{decimal(row.need_score, 3)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        검거율은 100%를 넘을 수 있습니다(예: 종로구는 서울지방경찰청의 검거 건수가 포함됨). 기준 연도가 자료마다 다릅니다.
      </p>
    </div>
  );
}
