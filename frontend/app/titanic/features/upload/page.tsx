import { FileUpload } from "@/components/file-upload";

// [추가 12/14] 피처 작업 파일 업로드 페이지 (메뉴 줄 ⋮⋮⋮ 런처의 "피처 작업" 타일로 들어옴)
// 업로드 화면은 components/file-upload.tsx
export default function TitanicFeatureUploadPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <FileUpload />
    </div>
  );
}
