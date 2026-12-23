"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import Link from "next/link";
import { ArrowLeft, BookUser, Inbox, Paperclip, PenLine, RotateCw, Send } from "lucide-react";
import { cn } from "cn";

import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// [추가 12/18] 관리자 메일함: 사무실(components/agent-office.tsx)의 메일함 아이콘을 누르면 나옴
// findme@paulrs.com 받은편지함을 읽고(목록·대화) 답장·새 메일만 쓴다. 지우기·보관·라벨은 두지 않음(구글 메일보다 단순하게)
// 데이터는 백엔드 /inbox/...(backend/spokes/launcher/inbox, 관리자만)만 거친다. 본문은 백엔드가 글자로 바꿔 줘서 HTML을 그리지 않는다

// 아래 타입은 backend/spokes/launcher/inbox/use_cases/dtos/inbox_dto.py와 필드명 일치
type InboxThread = {
  id: string;
  subject: string | null;
  sender: string | null;
  recipients: string[];
  email_count: number;
  has_attachment: boolean;
  read: boolean;
  received_at: string | null;
  folder: "inbox" | "sent";
};
type InboxThreadList = { address: string; threads: InboxThread[] };
type InboxAttachment = { filename: string; size: number | null };
type InboxEmail = {
  id: string;
  direction: "inbound" | "outbound";
  sender: string | null;
  recipients: string[];
  subject: string | null;
  body: string;
  attachments: InboxAttachment[];
  received_at: string | null;
};
type InboxThreadDetail = {
  id: string;
  subject: string | null;
  emails: InboxEmail[];
  reply_email_id: string | null;
  reply_recipients: string[];
};
type ThreadReadResult = { read: boolean };
type MailResult = { sent: boolean };

// [추가 12/23] 개발 보고 메일의 제목 앞부분. 매일 아침 보고를 보내는 듀엣(Claude Duet) 루틴에 적은 제목과 같아야 한다
const REPORT_SUBJECT = "[개발 보고]";

const TIME_FORMAT = new Intl.DateTimeFormat("ko-KR", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Seoul",
});

function timeLabel(iso: string | null) {
  return iso ? TIME_FORMAT.format(new Date(iso)) : "";
}

function sizeLabel(bytes: number | null) {
  if (bytes === null) return "";
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "요청을 처리하지 못했습니다.";
}

// [추가 12/23] openReport = 게이머를 눌러 들어옴. 목록이 오면 가장 최근 개발 보고를 바로 연다
export function MailInbox({
  manager,
  openReport,
  onBack,
  className,
}: {
  manager: ReactNode;
  openReport: boolean;
  onBack: () => void;
  className?: string;
}) {
  const [listKey, setListKey] = useState(0);
  const [list, setList] = useState<InboxThreadList | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [mode, setMode] = useState<"read" | "compose">("read");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InboxThreadDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const latestThread = useRef<string | null>(null); // 빠르게 다른 메일을 누르면 늦게 온 앞 응답은 버린다
  const box = useRef<HTMLElement>(null);
  const reportOpened = useRef(false); // 보고는 들어올 때 한 번만 연다 (새로고침이나 읽음 표시 뒤에 다시 열지 않게)

  const openLatestReport = useEffectEvent((threads: InboxThread[]) => {
    if (!openReport || reportOpened.current) return;
    reportOpened.current = true;
    box.current?.scrollIntoView(); // 휴대폰에서 아래로 내려와 게이머를 눌러도 메일함 맨 위부터 보이게
    const report = threads.find((thread) => thread.subject?.startsWith(REPORT_SUBJECT)); // 목록은 최근 것부터 온다
    if (report) void openThread(report);
    else setNotice(`최근 메일에 개발 보고가 없어요. 제목이 "${REPORT_SUBJECT}"로 시작하는 메일이 오면 여기서 바로 열려요.`);
  });

  useEffect(() => {
    let active = true;
    api<InboxThreadList>("/inbox/threads")
      .then((data) => {
        if (!active) return;
        setList(data);
        setListError(null);
        openLatestReport(data.threads);
      })
      .catch((error: unknown) => {
        if (active) setListError(messageOf(error));
      });
    return () => {
      active = false;
    };
  }, [listKey]);

  function refreshList() {
    setListKey((key) => key + 1);
  }

  async function loadThread(threadId: string) {
    const data = await api<InboxThreadDetail>(`/inbox/threads/${threadId}`);
    if (latestThread.current === threadId) setDetail(data);
  }

  async function openThread(thread: InboxThread) {
    latestThread.current = thread.id;
    setMode("read");
    setSelectedId(thread.id);
    setDetail(null);
    setDetailError(null);
    setNotice(null);
    try {
      await loadThread(thread.id);
    } catch (error) {
      if (latestThread.current === thread.id) setDetailError(messageOf(error));
      return;
    }
    if (thread.read) return;
    try {
      await api<ThreadReadResult>(`/inbox/threads/${thread.id}/read`, {});
      refreshList();
    } catch (error) {
      setNotice(`읽음 표시를 하지 못했어요. ${messageOf(error)}`);
    }
  }

  function startCompose() {
    latestThread.current = null;
    setMode("compose");
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    setNotice(null);
  }

  async function afterReply(threadId: string) {
    setNotice("답장을 보냈어요.");
    refreshList();
    try {
      await loadThread(threadId);
    } catch {
      // 보내기는 이미 끝남. 대화를 다시 못 읽어도 안내만 유지하고, 다시 누르면 새로 읽힌다
    }
  }

  function afterCompose() {
    setMode("read");
    setNotice("새 메일을 보냈어요. 상대가 답장하면 이 메일함에 같은 대화로 들어와요.");
    refreshList();
  }

  return (
    <section
      ref={box}
      aria-label="메일함"
      className={cn("flex min-h-0 scroll-mt-4 flex-col gap-3 rounded-2xl border bg-background p-3 shadow-sm", className)}
    >
      <header className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon-sm" onClick={onBack} aria-label="사무실로 돌아가기">
          <ArrowLeft aria-hidden="true" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold">메일함</h1>
          {list && <p className="truncate text-xs text-muted-foreground">{list.address}</p>}
        </div>
        {manager}
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={refreshList}>
            <RotateCw aria-hidden="true" />
            새로고침
          </Button>
          <Button size="sm" onClick={startCompose}>
            <PenLine aria-hidden="true" />새 메일
          </Button>
          {/* [추가 12/22] 주소록 관리 페이지(components/address-book.tsx)로 이동 */}
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/address-book">
              <BookUser aria-hidden="true" />
              주소록
            </Link>
          </Button>
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-lg border border-info-border bg-info/50 px-3 py-2 text-sm">
          {notice}
        </p>
      )}

      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[20rem_minmax(0,1fr)]">
        <ThreadList list={list} error={listError} selectedId={selectedId} onOpen={openThread} />
        {/* [추가 12/23] 휴대폰은 한 줄로 쌓여서, 보고를 보러 왔을 때는 메일을 긴 목록보다 위에 둔다 */}
        <div className={cn("min-h-[24rem] overflow-y-auto rounded-xl border bg-background p-4", openReport && "max-md:order-first")}>
          {mode === "compose" ? (
            <ComposeForm onSent={afterCompose} onCancel={() => setMode("read")} />
          ) : detailError ? (
            <FieldError>{detailError}</FieldError>
          ) : detail ? (
            <ThreadView detail={detail} onReplied={afterReply} />
          ) : (
            <p className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <Inbox className="size-8" aria-hidden="true" />
              {selectedId ? "메일을 불러오는 중이에요." : "왼쪽에서 메일을 고르세요."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function ThreadList({
  list,
  error,
  selectedId,
  onOpen,
}: {
  list: InboxThreadList | null;
  error: string | null;
  selectedId: string | null;
  onOpen: (thread: InboxThread) => void;
}) {
  return (
    <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
      {error && <FieldError>{error}</FieldError>}
      {!list && !error && <p className="p-3 text-sm text-muted-foreground">메일 목록을 불러오는 중이에요.</p>}
      {list && list.threads.length === 0 && (
        <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">아직 메일이 없어요.</p>
      )}
      {list && list.threads.length > 0 && (
        <ul className="flex flex-col gap-2">
          {list.threads.map((thread) => {
            const selected = thread.id === selectedId;
            const sent = thread.folder === "sent";
            return (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => onOpen(thread)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "flex w-full flex-col gap-1 rounded-xl border bg-background p-3 text-left transition-colors hover:bg-accent",
                    selected && "border-link ring-2 ring-link/20",
                  )}
                >
                  <span className="flex items-center gap-2 text-xs">
                    {!thread.read && (
                      <>
                        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-link" />
                        <span className="sr-only">안 읽음</span>
                      </>
                    )}
                    {sent && (
                      <Badge variant="outline" className="shrink-0 px-1.5 text-[10px]">
                        보냄
                      </Badge>
                    )}
                    <span className={cn("min-w-0 flex-1 truncate", !thread.read && "font-semibold")}>
                      {sent ? `받는 사람 ${thread.recipients.join(", ")}` : (thread.sender ?? "(보낸 사람 없음)")}
                    </span>
                    <span className="shrink-0 text-muted-foreground">{timeLabel(thread.received_at)}</span>
                  </span>
                  <span className={cn("flex items-center gap-1 text-sm", !thread.read && "font-semibold")}>
                    <span className="min-w-0 flex-1 truncate">{thread.subject ?? "(제목 없음)"}</span>
                    {thread.has_attachment && <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-label="첨부 있음" />}
                    {thread.email_count > 1 && (
                      <span className="shrink-0 text-xs text-muted-foreground">{thread.email_count}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ThreadView({ detail, onReplied }: { detail: InboxThreadDetail; onReplied: (threadId: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail.reply_email_id) return;
    setSending(true);
    setError(null);
    try {
      await api<MailResult>(`/inbox/threads/${detail.id}/reply`, { email_id: detail.reply_email_id, text });
      setText("");
      await onReplied(detail.id);
    } catch (sendError) {
      setError(messageOf(sendError));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold break-words">{detail.subject ?? "(제목 없음)"}</h2>
      <ol className="flex flex-col gap-3">
        {detail.emails.map((email) => (
          <li
            key={email.id}
            className={cn("rounded-xl border p-3", email.direction === "outbound" ? "ml-6 bg-info/40" : "mr-6 bg-background")}
          >
            <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{email.sender ?? "(보낸 사람 없음)"}</span>
              {email.direction === "outbound" && <span>→ {email.recipients.join(", ")}</span>}
              <span className="ml-auto">{timeLabel(email.received_at)}</span>
            </div>
            <p className="mt-2 text-sm break-words whitespace-pre-wrap">{email.body || "(내용 없음)"}</p>
            {email.attachments.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {email.attachments.map((file, index) => (
                  <li key={`${file.filename}-${index}`} className="flex items-center gap-1 rounded-md border px-2 py-1 text-xs">
                    <Paperclip className="size-3" aria-hidden="true" />
                    {file.filename}
                    <span className="text-muted-foreground">{sizeLabel(file.size)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>

      {detail.reply_email_id && (
        <form onSubmit={submit} className="flex flex-col gap-2 border-t pt-4">
          <FieldLabel htmlFor="inbox-reply">답장 → {detail.reply_recipients.join(", ")}</FieldLabel>
          <Textarea
            id="inbox-reply"
            className="min-h-32"
            placeholder="답장 내용을 입력하세요"
            maxLength={20000}
            required
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <FieldError>{error}</FieldError>
          <Button type="submit" className="self-end" disabled={sending || !text.trim()}>
            <Send aria-hidden="true" />
            {sending ? "보내는 중" : "답장 보내기"}
          </Button>
        </form>
      )}
    </div>
  );
}

function ComposeForm({ onSent, onCancel }: { onSent: () => void; onCancel: () => void }) {
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      await api<MailResult>("/inbox/send", { to, subject, text });
      onSent();
    } catch (sendError) {
      setError(messageOf(sendError));
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 className="mb-4 text-xl font-semibold">새 메일</h2>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="inbox-to">받는 사람</FieldLabel>
          <Input
            id="inbox-to"
            type="email"
            placeholder="name@example.com"
            maxLength={254}
            required
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="inbox-subject">제목</FieldLabel>
          <Input
            id="inbox-subject"
            maxLength={200}
            required
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="inbox-text">내용</FieldLabel>
          <Textarea
            id="inbox-text"
            className="min-h-48"
            maxLength={20000}
            required
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </Field>
        <FieldError>{error}</FieldError>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            취소
          </Button>
          <Button type="submit" disabled={sending || !to.trim() || !subject.trim() || !text.trim()}>
            <Send aria-hidden="true" />
            {sending ? "보내는 중" : "보내기"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
