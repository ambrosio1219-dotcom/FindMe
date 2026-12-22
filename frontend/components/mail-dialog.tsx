"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, SubmitEvent } from "react";
import { Check, Copy, FileText, Mail, Paperclip, X } from "lucide-react";

import { api } from "@/lib/api";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// [추가 12/18] "메일 보내기" 창: 푸터 아이콘 줄 마지막 메일 아이콘(components/social-links.tsx)을 누르면 열림 (LangTailor 사이트의 메일 보내기 창을 따름)
// 보내기는 백엔드 POST /send-email(main.py, Resend)이 findme@paulrs.com으로 보냄. 답장은 사용자가 적은 이메일로 감(Reply-To)
// 첨부 제한(최대 3개·합계 4MB·이미지/PDF/TXT/DOC/HWP)은 백엔드(backend/spokes/guest/mail/use_cases/interactors/mail_interactor.py)도 같은 기준으로 다시 검사함

// POST /send-email 응답 (backend/spokes/guest/mail/use_cases/dtos/mail_dto.py의 MailResult와 필드명 일치)
type MailResult = { sent: boolean };

const MAIL_ADDRESS = "findme@paulrs.com";
const MAX_FILES = 3;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024; // 합계 4MB (운영 서버 요청 크기 한도 4.5MB보다 작게)
const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.gif,.webp";
const FILE_ACCEPT = ".pdf,.txt,.doc,.docx,.hwp,.hwpx";

function sizeLabel(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

export function MailDialog() {
  const [replyTo, setReplyTo] = useState("");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(MAIL_ADDRESS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("주소를 복사하지 못했어요. 주소를 직접 선택해 복사해 주세요.");
    }
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const next = [...files, ...Array.from(event.target.files ?? [])];
    event.target.value = ""; // 같은 파일을 지웠다가 다시 고를 수 있게 비움
    if (next.length > MAX_FILES) {
      setError(`첨부 파일은 최대 ${MAX_FILES}개까지 보낼 수 있어요.`);
      return;
    }
    if (next.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_BYTES) {
      setError("첨부 파일은 모두 합쳐 4MB까지 보낼 수 있어요.");
      return;
    }
    setError("");
    setFiles(next);
  }

  function removeFile(index: number) {
    setFiles(files.filter((_, position) => position !== index));
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const body = new FormData();
    body.append("reply_to", replyTo);
    body.append("message", message);
    files.forEach((file) => body.append("files", file));
    setError("");
    setSent(false);
    setPending(true);

    try {
      await api<MailResult>("/send-email", body);
      setSent(true);
      setMessage("");
      setFiles([]);
    } catch (error) {
      setError(error instanceof Error ? error.message : "메일을 보내지 못했어요.");
    } finally {
      setPending(false);
    }
  }

  // 창을 닫으면 안내 문구만 지움 (쓰던 이메일·내용·첨부는 남겨 둠)
  function changeOpen(open: boolean) {
    if (!open) {
      setError("");
      setSent(false);
    }
  }

  return (
    <Dialog onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-foreground"
          aria-label="메일 보내기"
          title="메일 보내기"
        >
          <Mail className="size-4" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="flex-row items-center gap-3 text-left">
          <BrandMark className="size-10" />
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-xl">메일 보내기</DialogTitle>
            <DialogDescription>아래에서 바로 보내거나, 본인 메일함에서 직접 발송하셔도 됩니다.</DialogDescription>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-2 rounded-lg border bg-muted/50 p-4">
          <p className="text-xs text-muted-foreground">받는 사람 · 클릭하면 메일 주소가 복사됩니다</p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="link"
              className="h-auto p-0 text-base font-semibold text-foreground underline"
              onClick={copyAddress}
            >
              {MAIL_ADDRESS}
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            </Button>
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {copied ? "복사됨" : ""}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            메일 주소를 복사해 본인 메일함에서 발송하셔도 됩니다. 아래 양식을 이용하면 FindMe에게 바로 전송됩니다.
          </p>
        </div>

        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="mail-reply-to">회신받을 이메일</FieldLabel>
              <Input
                id="mail-reply-to"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                maxLength={254}
                required
                value={replyTo}
                onChange={(event) => setReplyTo(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="mail-message">내용</FieldLabel>
              <Textarea
                id="mail-message"
                className="min-h-40"
                placeholder="전달할 내용을 입력하세요"
                maxLength={5000}
                required
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </Field>
            <Field>
              <p className="text-xs text-muted-foreground">
                첨부파일 (선택, 최대 {MAX_FILES}개) — 이미지 또는 PDF/TXT/DOC/HWP 첨부 가능 (합계 4MB)
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => imageInput.current?.click()}>
                  <Paperclip aria-hidden="true" />
                  이미지 선택
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                  <FileText aria-hidden="true" />
                  파일 선택
                </Button>
                <input ref={imageInput} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={addFiles} />
                <input ref={fileInput} type="file" accept={FILE_ACCEPT} multiple hidden onChange={addFiles} />
              </div>
              {files.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {files.map((file, index) => (
                    <li key={`${file.name}-${index}`} className="flex items-center gap-2 text-sm">
                      <span className="truncate">{file.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{sizeLabel(file.size)}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${file.name} 첨부 빼기`}
                        onClick={() => removeFile(index)}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Field>
            <FieldError>{error}</FieldError>
            {sent && (
              <p role="status" className="text-sm text-green-600 dark:text-green-500">
                메일을 보냈습니다. 입력하신 이메일로 회신드릴게요.
              </p>
            )}
            <div className="flex justify-end">
              <Button type="submit" disabled={pending || !replyTo.trim() || !message.trim()}>
                {pending ? "보내는 중…" : "보내기"}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
