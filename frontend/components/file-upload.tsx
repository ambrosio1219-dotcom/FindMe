"use client";

import { useState, type ChangeEvent, type DragEvent } from "react";
import { FileText, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// [추가 12/14] 파일 업로드 화면 (메뉴 줄 ⋮⋮⋮ 런처의 "피처 작업" 타일로 들어오는 /titanic/features/upload 화면)
// CSV·XLS·XLSX 파일을 고르고(눌러서 선택 또는 끌어다 놓기) "업로드"를 누르면 lib/api.ts를 거쳐 백엔드 POST /feature/upload로 보냄
// → 백엔드가 backend/launcher/feature/data 에 저장
// 백엔드 응답 모양 (backend/launcher/feature/model/feature_model.py의 UploadResult·FilePreview와 같은 모양)
// [추가 12/16] preview = 저장한 파일 내용 미리보기 (열 이름 A, B, C …, 행은 파일의 1행부터 최대 100행, 빈 칸은 null)
type FilePreview = {
  sheet_name: string | null;
  sheet_count: number;
  row_count: number;
  column_count: number;
  columns: string[];
  rows: (string | null)[][];
};
type UploadResult = { filename: string; size: number; preview: FilePreview | null; preview_error: string | null };

export function FileUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState<UploadResult | null>(null);

  function choose(picked: File | undefined) {
    if (!picked) return;
    // [수정 12/14] .xls도 허용 (i = 대소문자 무시). [수정 12/16] .xlsx(엑셀 2007 이후)도 허용. x? = x가 있어도 되고 없어도 됨
    if (!/\.(csv|xlsx?)$/i.test(picked.name)) {
      setError("CSV·XLS·XLSX 파일만 올릴 수 있어요.");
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
        <CardDescription>피처 작업에 쓸 CSV·XLS·XLSX 파일을 올려 주세요</CardDescription>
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
          <input type="file" accept=".csv,text/csv,.xls,application/vnd.ms-excel,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={onChange} />
          <Upload className="size-8 text-muted-foreground" aria-hidden="true" />
          <span className="font-medium">CSV·XLS·XLSX 파일을 끌어다 놓거나 눌러서 선택하세요</span>
          <span className="text-xs text-muted-foreground">예: train.csv, population.xls, cctv.xlsx · 파일 하나</span>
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

        {saved && <UploadPreview result={saved} />}
      </CardContent>
    </Card>
  );
}

// [추가 12/16] 업로드 결과: 저장한 파일 내용을 엑셀처럼(열 A, B, C …·행 번호) 표로 보여 줌. 머리글은 짐작하지 않고 파일 그대로
// 표 영역 안에서 위아래·좌우로 스크롤되고, 열 이름 줄은 위에 고정됨
// (shadcn Table의 바깥 상자가 좌우 스크롤을 따로 잡지 않게 overflow-visible로 풀고, 이 상자가 양쪽을 맡음)
function UploadPreview({ result }: { result: UploadResult }) {
  const { preview } = result;
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 className="font-semibold">업로드 결과</h2>
      {result.preview_error && <p role="alert" className="text-sm text-destructive">{result.preview_error}</p>}
      {preview && (
        <>
          <p className="text-sm">
            <span className="font-medium">{result.filename}</span>
            <span className="text-muted-foreground">
              {" "}
              · {preview.row_count}행 · {preview.column_count}열
              {preview.sheet_name !== null && ` · 시트 "${preview.sheet_name}"`}
            </span>
          </p>
          <div className="max-h-[28rem] overflow-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted">
                <TableRow>
                  <TableHead className="w-12 text-right text-muted-foreground">#</TableHead>
                  {preview.columns.map((column) => (
                    <TableHead key={column}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.rows.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    <TableCell className="text-right text-xs text-muted-foreground">{rowIndex + 1}</TableCell>
                    {row.map((value, columnIndex) => (
                      <TableCell key={preview.columns[columnIndex]} className="max-w-72 truncate" title={value ?? undefined}>
                        {value}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">
            {preview.rows.length < preview.row_count
              ? `앞 ${preview.rows.length}행만 보여 줍니다 (전체 ${preview.row_count}행). `
              : "모든 행을 보여 줍니다. "}
            머리글을 짐작하지 않고 파일 그대로 보여 줍니다.
            {preview.sheet_count > 1 && ` 엑셀은 첫 번째 시트만 읽습니다 (시트 ${preview.sheet_count}개).`}
          </p>
        </>
      )}
    </section>
  );
}
