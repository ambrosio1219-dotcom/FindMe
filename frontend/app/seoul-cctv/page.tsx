import Link from "next/link";
import { Bell, Cctv, ShieldAlert, Users } from "lucide-react";
import { SeoulIndicatorTable } from "@/components/seoul-indicator-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { SeoulSimulation } from "./seoul-simulation";

// [수정 12/17] 서울 CCTV 실습 페이지 (☰ 메뉴 > 데이터 > 서울 CCTV): 배너 · 01~09 목차 · 고른 단계 내용
// 단계는 주소 ?step=05 로 고른다 (서버 컴포넌트라 화면 상태 없음). 05 표만 백엔드 GET /seoul/indicators를 부르는 클라이언트 컴포넌트
// [수정 12/18] 09는 시뮬레이션 설정(POST /seoul/allocation) + 지도(GET /seoul/map)를 묶은 클라이언트 컴포넌트 SeoulSimulation
const GROUPS = [
  { title: "데이터 준비", steps: [["01", "데이터 수집"], ["02", "데이터 탐색"], ["03", "Geocoding API 실습 (선택)"]] },
  { title: "데이터 분석 및 설계", steps: [["04", "데이터 진단 및 전처리"], ["05", "자치구별 지표 비교"], ["06", "프로젝트 아키텍처"]] },
  { title: "최적화 및 시각화", steps: [["07", "추천 디자인 패턴"], ["08", "최적화 알고리즘 (Strategy 패턴)"], ["09", "Folium 지도 시각화"]] },
];
const DONE = ["01", "03", "04", "05", "09"]; // 내용이 있는 단계. 나머지는 "준비 중"

// 01 데이터 수집: 세 자료 모두 서울 열린데이터광장, 파일은 backend/launcher/seoul/data
const DATASETS = [
  {
    icon: ShieldAlert, title: "서울시 5대 범죄 발생현황", file: "crime.csv", year: "2021년",
    description: "자치구별 살인·강도·강간·절도·폭력의 발생 건수와 검거 건수를 연도별로 비교합니다.",
    tags: ["5대 범죄", "발생·검거", "연도별"],
  },
  {
    icon: Cctv, title: "서울시 자치구별 CCTV 설치현황", file: "cctv.xlsx", year: "2025년 누적",
    description: "범죄 예방과 수사를 위해 자치구마다 설치한 방범용 CCTV 대수입니다.",
    tags: ["방범용 CCTV", "자치구별", "설치 대수"],
  },
  {
    icon: Users, title: "서울시 등록인구 통계", file: "population.csv", year: "2025년",
    description: "자치구별 세대 수와 인구입니다. 인구 대비 CCTV 대수와 범죄 발생률을 계산할 때 씁니다.",
    tags: ["세대 수", "인구", "자치구별"],
  },
];

function DataCollection() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        {DATASETS.map((data) => (
          <Card key={data.file} className="gap-3">
            <CardHeader className="items-center text-center">
              <span className="mx-auto mb-2 flex size-16 items-center justify-center rounded-full border bg-muted">
                <data.icon className="size-7 text-primary" aria-hidden="true" />
              </span>
              <CardDescription className="text-xs">서울 열린데이터광장</CardDescription>
              <CardTitle className="text-base">{data.title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
              <p>{data.description}</p>
              <div className="flex flex-wrap gap-1">
                {data.tags.map((tag) => <Badge key={tag} variant="outline">{tag}</Badge>)}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Bell className="size-4" aria-hidden="true" />알림</CardTitle>
          <CardDescription>
            자료마다 기준 연도가 다릅니다. 범죄는 2021년, CCTV·인구는 2025년 자료로 25개 구에 신규 CCTV 1,000대를 배분합니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow><TableHead>데이터</TableHead><TableHead>적용 기준</TableHead><TableHead>파일명</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {DATASETS.map((data) => (
                <TableRow key={data.file}>
                  <TableCell>{data.title}</TableCell>
                  <TableCell>{data.year}</TableCell>
                  <TableCell><code className="rounded bg-muted px-1.5 py-0.5 text-xs">{data.file}</code></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// 03·04처럼 설명만 있는 단계
function Notes({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

function StepContent({ step }: { step: string }) {
  if (step === "01") return <DataCollection />;
  if (step === "03") {
    return (
      <Notes items={[
        "경찰서 이름 25개 → Google Geocoding API → 주소·위도·경도·자치구 → police_station.csv (backend/launcher/seoul/data)",
        "교수님 자료처럼 구마다 1곳(구 이름 경찰서, 중구는 중부경찰서)이라 구 이름으로 다른 자료와 바로 합칠 수 있습니다.",
        "자치구는 주소 글자가 아니라 응답의 행정구역 항목에서 꺼내고, 없으면 좌표로 다시 찾습니다(노원·강북).",
        "경찰서 좌표는 실제 사건이 일어난 위치가 아닙니다. 범죄 통계는 경찰관서 주소지 기준입니다.",
      ]} />
    );
  }
  if (step === "04") {
    return (
      <Notes items={[
        "CCTV·범죄·인구를 구 이름(25개)으로 하나의 표로 합칩니다. 이름이 하나라도 맞지 않으면 멈춥니다.",
        "범죄 자료의 '-'는 0건으로 읽습니다(원본 소계·합계로 확인).",
        "합친 결과로 만든 지표는 05 자치구별 지표 비교에서 볼 수 있습니다.",
      ]} />
    );
  }
  if (step === "05") return <SeoulIndicatorTable />;
  if (step === "09") return <SeoulSimulation />;
  return <p className="py-10 text-center text-sm text-muted-foreground">이 단계는 아직 준비 중입니다.</p>;
}

export default async function SeoulCctvPage({ searchParams }: { searchParams: Promise<{ step?: string | string[] }> }) {
  const { step: requested } = await searchParams;
  const allSteps = GROUPS.flatMap((group) => group.steps);
  const current = allSteps.find(([no]) => no === requested) ?? allSteps[0];

  return (
    <div className="flex flex-1 flex-col bg-background p-4 font-sans">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        {/* 배너 */}
        <div className="flex items-center gap-4 rounded-xl bg-linear-to-r from-slate-900 via-blue-950 to-indigo-900 px-6 py-10 text-white">
          <Cctv className="size-12 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm text-white/70">Seoul CCTV · Data Analysis Project</p>
            <h1 className="text-2xl font-bold">내가 서울시장이라면 CCTV 1,000대를 어디에 배분할까?</h1>
          </div>
        </div>

        {/* 목차: 고른 단계는 진하게, 아직 내용이 없는 단계는 흐리게 */}
        <nav aria-label="실습 단계" className="grid gap-4 rounded-xl border p-4 md:grid-cols-3">
          {GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-1">
              <p className="px-2 text-xs font-semibold">{group.title}</p>
              {group.steps.map(([no, title]) => (
                <Link
                  key={no}
                  href={`/seoul-cctv?step=${no}`}
                  aria-current={no === current[0] ? "step" : undefined}
                  className={cn(
                    "rounded-md px-2 py-1.5 text-sm hover:bg-muted",
                    no === current[0] && "bg-muted font-semibold",
                    !DONE.includes(no) && "text-muted-foreground",
                  )}
                >
                  {no} {title}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        {/* 고른 단계 내용 */}
        <section className="flex flex-col gap-4 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{current[0]} {current[1]}</h2>
            <Badge variant="secondary">실습 프로젝트 02</Badge>
          </div>
          <StepContent step={current[0]} />
        </section>
      </div>
    </div>
  );
}
