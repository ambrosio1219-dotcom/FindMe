import { FeatureTable } from "@/components/feature-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// [추가 12/14] 피처 엔지니어링 페이지 (타이타닉 대시보드의 "피처 엔지니어링" 버튼으로 들어옴)
// 표는 components/feature-table.tsx, 데이터는 백엔드 GET /titanic/features
// [수정 12/16] 표가 타이타닉 페이지 02 섹션에도 들어가면서 카드 틀을 빼서, 이 페이지에서 카드로 감쌈
export default function TitanicFeaturesPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <Card className="mx-auto w-full max-w-5xl">
        <CardHeader>
          <CardTitle className="text-xl">피처 엔지니어링</CardTitle>
        </CardHeader>
        <CardContent>
          <FeatureTable />
        </CardContent>
      </Card>
    </div>
  );
}
