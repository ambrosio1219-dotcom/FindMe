"use client";

import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { SendHorizontal } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { messageOf } from "@/lib/presence-store";

// [추가 12/24] 작업장(components/workshop.tsx) 오른쪽 칸: 팀 채팅과 방별 구성원(children)을 탭으로 바꿔 봄
// 글은 백엔드 /workshop/messages가 팀원에게만 준다 (최근 50개, 오래된 것부터). 작업장을 보고 있는 동안만 5초마다 새로 읽음
// 응답 모양: backend/spokes/workspace/workshop/use_cases/dtos/workshop_dto.py의 ChatMessages와 필드명 같음
type ChatMessage = { id: number; member_id: number; name: string; text: string; created_at: string };
type ChatMessages = { messages: ChatMessage[] };

const POLL_MS = 5_000;
const MAX_LENGTH = 500; // 백엔드 ChatRequest와 같게
const TIME_FORMAT = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" });

const lastIdOf = (messages: ChatMessage[] = []) => messages.at(-1)?.id ?? 0;
// 먼저 보낸 요청의 답이 늦게 와도 방금 보낸 글이 사라졌다 나타나지 않게, 더 옛날 목록이면 버림
const newer = (next: ChatMessage[]) => (current?: ChatMessage[]) => (lastIdOf(next) < lastIdOf(current) ? current : next);

export function WorkshopSidebar({ memberId, children }: { memberId: number | null | undefined; children: ReactNode }) {
  const [tab, setTab] = useState("chat");
  const [messages, setMessages] = useState<ChatMessage[]>();
  const [seenId, setSeenId] = useState(0); // 구성원 탭으로 넘어갈 때까지 본 마지막 글
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const unread = tab === "members" ? (messages ?? []).filter(({ id }) => id > seenId).length : 0;
  const error = sendError || loadError;

  useEffect(() => {
    const load = () => {
      if (document.visibilityState !== "visible") return;
      api<ChatMessages>("/workshop/messages").then(
        ({ messages: next }) => {
          setMessages(newer(next));
          setLoadError("");
        },
        (reason: unknown) => setLoadError(messageOf(reason)),
      );
    };
    load();
    const timer = setInterval(load, POLL_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  function changeTab(next: string) {
    setTab(next);
    setSeenId(lastIdOf(messages));
  }

  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError("");
    try {
      const { messages: next } = await api<ChatMessages>("/workshop/messages", { text });
      setMessages(newer(next));
      setDraft("");
    } catch (reason) {
      setSendError(messageOf(reason)); // 쓴 글은 지우지 않아서 다시 보낼 수 있음
    } finally {
      setSending(false);
    }
  }

  return (
    <aside aria-label="채팅과 구성원" className="flex min-h-0 min-w-0 flex-col rounded-2xl border bg-background p-3 shadow-sm">
      <Tabs value={tab} onValueChange={changeTab} className="min-h-0 flex-1">
        <TabsList className="w-full">
          <TabsTrigger value="chat">
            채팅
            {unread > 0 && <Badge aria-label={`새 글 ${unread}개`}>{unread}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="members">구성원</TabsTrigger>
        </TabsList>
        <TabsContent value="chat" className="flex h-96 min-h-0 flex-none flex-col gap-2 xl:h-auto xl:flex-1">
          {messages ? (
            <ChatLog messages={messages} memberId={memberId} />
          ) : (
            <p role="status" className="flex-1 py-6 text-center text-sm text-muted-foreground">{!loadError && "채팅을 불러오는 중…"}</p>
          )}
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <form onSubmit={send} className="flex gap-2">
            <Input
              aria-label="보낼 글"
              placeholder="팀원에게 보내기"
              autoComplete="off"
              maxLength={MAX_LENGTH}
              value={draft}
              readOnly={sending}
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button type="submit" size="icon" aria-label="보내기" disabled={sending || !draft.trim()}>
              <SendHorizontal aria-hidden="true" />
            </Button>
          </form>
        </TabsContent>
        <TabsContent value="members" className="grid min-h-0 content-start gap-3 overflow-y-auto sm:grid-cols-2 xl:grid-cols-1">
          {children}
        </TabsContent>
      </Tabs>
    </aside>
  );
}

function ChatLog({ messages, memberId }: { messages: ChatMessage[]; memberId: number | null | undefined }) {
  const log = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const lastId = lastIdOf(messages);
  const lastIsMine = messages.at(-1)?.member_id === memberId;

  // 새 글이 오면 맨 아래로. 위로 올려 옛 글을 읽는 중이면 내가 보낸 글일 때만 내려감
  useEffect(() => {
    if (log.current && (atBottom.current || lastIsMine)) log.current.scrollTop = log.current.scrollHeight;
  }, [lastId, lastIsMine]);

  return (
    <div
      ref={log}
      role="log"
      aria-label="팀 채팅"
      tabIndex={0}
      onScroll={({ currentTarget: box }) => {
        atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      }}
      className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-md pr-1 text-sm wrap-anywhere"
    >
      {messages.length === 0 && <p className="py-6 text-center text-muted-foreground">아직 글이 없어요. 첫 글을 남겨 보세요.</p>}
      {messages.map((message) => {
        const mine = message.member_id === memberId;
        return (
          <article key={message.id} className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
            <p className="px-1 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{mine ? "나" : message.name}</span>{" "}
              <time dateTime={message.created_at}>{TIME_FORMAT.format(new Date(message.created_at))}</time>
            </p>
            <p className={cn("max-w-[90%] rounded-lg border px-3 py-2 whitespace-pre-wrap", mine ? "border-info-border bg-info" : "bg-muted")}>
              {message.text}
            </p>
          </article>
        );
      })}
    </div>
  );
}
