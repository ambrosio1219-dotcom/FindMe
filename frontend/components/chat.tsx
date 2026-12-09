"use client";

import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { cn } from "cn";
import { api, ApiError } from "@/lib/api";
import { useUserStore } from "@/lib/user-store";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Message = { role: "나" | "FindMe" | "오류"; text: string };

// FindMe AI 채팅 (/ai). 로그아웃은 모든 페이지 공통 메뉴 줄(components/site-nav.tsx)의 계정 메뉴에 있음
// 세션이 끊기면(401) 로그인 상태를 비워서 app/app-shell.tsx가 로그인 화면을 보여주게 함
export function Chat() {
  const setUser = useUserStore((state) => state.setUser);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const log = useRef<HTMLElement>(null);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending]);

  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || pending) return;
    setQuestion("");
    setPending(true);
    setMessages((items) => [...items, { role: "나", text }]);
    try {
      const { answer } = await api<{ answer: string }>("/chat", { question: text });
      setMessages((items) => [...items, { role: "FindMe", text: answer }]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        return;
      }
      setMessages((items) => [...items, {
        role: "오류", text: error instanceof Error ? error.message : "응답 오류",
      }]);
    } finally {
      setPending(false);
    }
  }

  // 공통 메뉴 아래 남은 높이를 채우는 가운데 760px 칸: 제목 / 대화 기록(스크롤) / 입력줄
  return (
    <main className="mx-auto grid min-h-0 w-full max-w-[760px] flex-1 grid-rows-[auto_minmax(0,1fr)_auto] bg-background font-sans">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <h1 className="text-2xl font-semibold">FindMe</h1>
      </header>
      <section ref={log} role="log" aria-label="대화 기록" className="overflow-y-auto px-4 py-1 wrap-anywhere">
        {messages.length === 0 && (
          <div>
            <p className="my-4 text-muted-foreground">나라의 수도나 통화, 태양계 행성의 순서를 물어보세요.</p>
            <ul className="my-4 list-disc pl-10">
              <li>한국의 수도는 어디야?</li>
              <li>영국의 통화는 뭐야?</li>
              <li>지구는 몇 번째 행성인가?</li>
            </ul>
          </div>
        )}
        {messages.map((message, index) =>
          message.role === "나" ? (
            // 내 질문: 오른쪽 정렬, GitHub 안내 상자처럼 옅은 파랑
            <article
              key={index}
              aria-label="내 질문"
              className="my-4 ml-auto w-fit max-w-[85%] rounded-md border border-info-border bg-info px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap"
            >
              {message.text}
            </article>
          ) : (
            // 답변·오류: GitHub 댓글처럼 왼쪽 로고 + 회색 머리줄(이름) 상자
            <div key={index} className="my-4 flex max-w-[85%] gap-2">
              <BrandMark />
              <article aria-label={message.role} className="min-w-0 rounded-md border">
                <strong
                  className={cn(
                    "block border-b bg-muted px-3.5 py-1.5 text-sm",
                    message.role === "오류" && "text-destructive",
                  )}
                >
                  {message.role}
                </strong>
                <div className="px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap">{message.text}</div>
              </article>
            </div>
          ),
        )}
        {pending && <p className="my-4 text-muted-foreground">FindMe가 답변을 준비하고 있습니다.</p>}
      </section>
      <form onSubmit={send} className="flex items-center gap-2 border-t p-4">
        <Label htmlFor="question" className="shrink-0">질문</Label>
        <Input
          id="question"
          placeholder="질문을 입력하세요."
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          required
        />
        <Button type="submit" disabled={pending}>보내기</Button>
      </form>
    </main>
  );
}
