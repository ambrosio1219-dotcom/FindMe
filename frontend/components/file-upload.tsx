"use client";

import { useState, type ChangeEvent, type DragEvent } from "react";
import { FileText, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// [추가 12/14] 파일 업로드 화면 (메뉴 줄 ⋮⋮⋮ 런처의 "피처 작업" 타일로 들어오는 /titanic/features/upload 화면)
// CSV·XLS 파일을 고르고(눌러서 선택 또는 끌어다 놓기) "업로드"를 누르면 lib/api.ts를 거쳐 백엔드 POST /feature/upload로 보냄
// → 백엔드가 backend/launcher/feature/data 에 저장
// 백엔드 응답 모양 (backend/launcher/feature/model/feature_model.py의 UploadResult와 같은 모양)
type UploadResult = { filename: string; size: number };

export function FileUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState<UploadResult | null>(null);

  function choose(picked: File | undefined) {
    if (!picked) return;
    if (!/\.(csv|xls)$/i.test(picked.name)) { // [수정 12/14] .xls도 허용 (i = 대소문자 무시)
      setError("CSV·XLS 파일만 올릴 수 있어요.");
      return;
    }
    setError("");
    setSaved(null);
    setFile(picked);
  }

  async function upload() {
    if (!file) return;
    const form = new FormData();
    form.append("file", file); // 백엔드 upload_feature_file(file: UploadFile)의 이름과 같아야 함
    setUploading(true);
    setError("");
    try {
      setSaved(await api<UploadResult>("/feature/upload", form));
      setFile(null);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "업로드 오류");
    } finally {
      setUploading(false);
    }
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    choose(event.target.files?.[0]);
    event.target.value = ""; // 같은 파일을 지웠다가 다시 골라도 선택되게 비움
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault(); // 브라우저가 파일을 새 창으로 여는 기본 동작을 막음
    setDragging(false);
    choose(event.dataTransfer.files[0]);
  }

  return (
    <Card className="mx-auto w-full max-w-5xl">
      <CardHeader>
        <CardTitle className="text-xl">피처 작업 · 파일 업로드</CardTitle>
        <CardDescription>피처 작업에 쓸 CSV·XLS 파일을 올려 주세요</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-10 text-center transition-colors focus-within:ring-[3px] focus-within:ring-ring/50",
            dragging ? "border-primary bg-muted" : "hover:bg-muted/50",
          )}
        >
          <input type="file" accept=".csv,text/csv,.xls,application/vnd.ms-excel" className="sr-only" onChange={onChange} />
          <Upload className="size-8 text-muted-foreground" aria-hidden="true" />
          <span className="font-medium">CSV·XLS 파일을 끌어다 놓거나 눌러서 선택하세요</span>
          <span className="text-xs text-muted-foreground">예: train.csv, population.xls · 파일 하나</span>
        </label>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {file && (
          <div className="flex items-center gap-3 rounded-lg border p-3">
            <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setFile(null)} aria-label="선택한 파일 지우기">
              <X />
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <p role="status" className="text-xs text-muted-foreground">
            {saved
              ? `${saved.filename} 저장 완료 (${(saved.size / 1024).toFixed(1)} KB)`
              : "같은 이름의 파일이 있으면 새 파일로 바뀌어요."}
          </p>
          <Button onClick={upload} disabled={!file || uploading}>
            {uploading ? "업로드 중…" : "업로드"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
