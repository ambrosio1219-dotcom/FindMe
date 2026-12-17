import { SeoulIndicatorTable } from "@/components/seoul-indicator-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// [추가 12/17] 서울 CCTV 실습 페이지 (☰ 메뉴 > 데이터 > 서울 CCTV)
// 표는 components/seoul-indicator-table.tsx, 데이터는 백엔드 GET /seoul/indicators
export default function SeoulCctvPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <Card className="mx-auto w-full max-w-6xl">
        <CardHeader>
          <CardTitle className="text-xl">서울 CCTV · 05 자치구별 지표 비교</CardTitle>
          <CardDescription>내가 서울시장이라면 CCTV 1,000대를 어디에 배분할까? 25개 구를 치안 수요 점수 순으로 보여 줍니다.</CardDescription>
        </CardHeader>
        <CardContent>
          <SeoulIndicatorTable />
        </CardContent>
      </Card>
    </div>
  );
}
