import { FeatureTable } from "@/components/feature-table";

// [추가 12/14] 피처 엔지니어링 페이지 (타이타닉 대시보드의 "피처 엔지니어링" 버튼으로 들어옴)
// 표는 components/feature-table.tsx, 데이터는 백엔드 GET /titanic/features
export default function TitanicFeaturesPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <FeatureTable />
    </div>
  );
}
