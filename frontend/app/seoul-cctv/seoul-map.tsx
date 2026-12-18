"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { AllocationResult } from "./simulation-form";

// 교수님 seoul-map.tsx(58bb0bb)와 같다.
// [교수님 코드와 다른 곳 12/18] 지도·상관관계·히트맵 탭이 없다. 상관관계·히트맵 그래프 이미지(district-analysis.tsx)가 우리에게 없어서
// 교수님의 MapPanel을 SeoulMap으로 바로 내보낸다

interface DistrictMap {
  district: string;
  crime_count: number;
  arrest_count: number;
  crime_per_10k: number;
  cctv_count: number;
  population: number;
  station_lat: number;
  station_lng: number;
  boundary: number[][];
}

type MetricKey = "added_cctv" | "crime_count" | "crime_per_10k" | "arrest_count" | "cctv_count" | "population";
type Metric = { key: MetricKey; label: string; unit: string; digits: number };

const ADDED_METRIC: Metric = { key: "added_cctv", label: "신규 배분", unit: "대", digits: 0 };

const METRICS: Metric[] = [
  { key: "crime_count", label: "범죄 건수 (2021)", unit: "건", digits: 0 },
  { key: "crime_per_10k", label: "인구 1만 명당 범죄", unit: "건", digits: 1 },
  { key: "arrest_count", label: "검거 건수 (2021)", unit: "건", digits: 0 },
  { key: "cctv_count", label: "CCTV 수 (2025)", unit: "대", digits: 0 },
  { key: "population", label: "인구 (2025)", unit: "명", digits: 0 },
];

// ColorBrewer Reds 5단계: 밝을수록 낮고 진할수록 높다
const REDS = ["#fee5d9", "#fcae91", "#fb6a4a", "#de2d26", "#a50f15"];
const MAP_WIDTH = 600;

function formatValue(value: number, unit: string, digits: number) {
  return `${value.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}${unit}`;
}

export function SeoulMap({ allocation }: { allocation: AllocationResult | null }) {
  const [districts, setDistricts] = useState<DistrictMap[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  // 새 배분 결과가 오면 사용자가 다시 고를 때까지 신규 배분 지표를 보여 준다
  const [choice, setChoice] = useState<{ metric: Metric; allocation: AllocationResult | null }>({ metric: METRICS[0], allocation: null });
  const metrics = allocation ? [ADDED_METRIC, ...METRICS] : METRICS;
  const metric = allocation && choice.allocation !== allocation ? ADDED_METRIC
    : metrics.includes(choice.metric) ? choice.metric : METRICS[0];
  const added = new Map(allocation?.districts.map((item) => [item.district, item.added_cctv]));
  const valueOf = (district: DistrictMap, key: MetricKey) => key === "added_cctv" ? added.get(district.district) ?? 0 : district[key];
  const [selected, setSelected] = useState<DistrictMap | null>(null);

  useEffect(() => {
    let active = true;

    api<DistrictMap[]>("/seoul/map")
      .then((data) => {
        if (!Array.isArray(data) || data.length === 0) throw new Error("Invalid Seoul map");
        if (active) setDistricts(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });

    return () => { active = false; };
  }, []);

  // 위도에 따라 경도 간격이 줄어드는 만큼 가로를 줄여 서울 모양을 유지한다
  const projection = useMemo(() => {
    if (!districts) return null;
    const points = districts.flatMap(({ boundary }) => boundary);
    const lngs = points.map(([lng]) => lng);
    const lats = points.map(([, lat]) => lat);
    const minLng = Math.min(...lngs);
    const maxLat = Math.max(...lats);
    const minLat = Math.min(...lats);
    const lngScale = Math.cos(((maxLat + minLat) / 2) * Math.PI / 180);
    const scale = MAP_WIDTH / ((Math.max(...lngs) - minLng) * lngScale);
    return {
      height: (maxLat - minLat) * scale,
      point: (lng: number, lat: number) => [(lng - minLng) * lngScale * scale, (maxLat - lat) * scale] as const,
    };
  }, [districts]);

  if (loadError) return <p role="alert" className="text-sm text-destructive">서울 지도 데이터를 불러오지 못했습니다.</p>;
  if (!districts || !projection) return <p role="status" className="text-sm text-muted-foreground">지도를 불러오는 중입니다.</p>;

  const values = districts.map((district) => valueOf(district, metric.key));
  // 자신보다 작은 구의 비율로 5분위를 정해 구 사이 차이가 고르게 보이게 한다
  const colorOf = (value: number) =>
    REDS[Math.floor((values.filter((other) => other < value).length * REDS.length) / values.length)];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
        <div className="rounded-2xl border border-border bg-muted/40 p-3">
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${projection.height}`}
            role="group"
            aria-label={`서울시 자치구별 ${metric.label} 지도`}
            className="h-auto w-full"
          >
            {districts.map((district) => (
              <path
                key={district.district}
                d={`M${district.boundary.map(([lng, lat]) => projection.point(lng, lat).join(",")).join("L")}Z`}
                fill={colorOf(valueOf(district, metric.key))}
                stroke="#ffffff"
                strokeWidth={1.5}
                tabIndex={0}
                aria-label={`${district.district} ${metric.label} ${formatValue(valueOf(district, metric.key), metric.unit, metric.digits)}`}
                className="cursor-pointer outline-none"
                onMouseEnter={() => setSelected(district)}
                onFocus={() => setSelected(district)}
                onClick={() => setSelected(district)}
              />
            ))}
            {selected && (
              <path
                d={`M${selected.boundary.map(([lng, lat]) => projection.point(lng, lat).join(",")).join("L")}Z`}
                fill="none"
                stroke="#333333"
                strokeWidth={3}
                pointerEvents="none"
              />
            )}
            {districts.map((district) => {
              const [x, y] = projection.point(district.station_lng, district.station_lat);
              return <circle key={district.district} cx={x} cy={y} r={5} fill="#222222" stroke="#ffffff" strokeWidth={2} pointerEvents="none" />;
            })}
          </svg>
        </div>

        <div role="group" aria-label="지도에 표시할 지표" className="rounded-2xl border border-border p-3">
          <p aria-live="polite" className="mb-2 text-sm font-bold">
            {selected ? selected.district : <span className="font-normal text-muted-foreground">지도에서 구를 가리키세요.</span>}
          </p>
          <ul className="space-y-1">
            {metrics.map((item) => {
              const max = Math.max(1, ...districts.map((district) => valueOf(district, item.key)));
              const active = item.key === metric.key;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setChoice({ metric: item, allocation })}
                    className={`w-full rounded-lg p-2 text-left text-sm transition-colors hover:bg-muted ${active ? "bg-muted font-semibold" : ""}`}
                  >
                    <span className="mb-1.5 flex justify-between gap-2">
                      <span>{item.label}</span>
                      <span className="tabular-nums">{selected ? formatValue(valueOf(selected, item.key), item.unit, item.digits) : "—"}</span>
                    </span>
                    <span aria-hidden="true" className="block h-2 rounded-full bg-slate-200 dark:bg-background">
                      <span
                        className={`block h-full rounded-full transition-[width] duration-300 ${active ? "bg-[#de2d26]" : "bg-slate-500 dark:bg-primary"}`}
                        style={{ width: `${selected ? (valueOf(selected, item.key) / max) * 100 : 0}%` }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">막대 길이는 25개 구 중 최댓값 대비 비율입니다.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span>낮음</span>
          {REDS.map((color) => <span key={color} aria-hidden="true" className="h-3 w-5" style={{ background: color }} />)}
          <span>높음</span>
          <span className="ml-1">(5분위)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-full border-2 border-white bg-[#222222]" />
          <span>경찰서 위치</span>
        </div>
      </div>
      <p className="text-sm leading-6 break-keep text-muted-foreground">
        Folium 지도와 같은 자치구별 지표입니다. 범죄·검거는 2021년, CCTV·인구는 2025년 기준입니다.
      </p>
    </div>
  );
}
