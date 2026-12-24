"use client";

import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { leaveTeam, leaveTeamNow, usePresenceStore, type Place } from "@/lib/presence-store";

// [추가 12/23] 라운지·작업장 문: 팀원만 들여보내고, 머무는 동안 "여기 있음"을 알린다 (app/app-shell.tsx가 두 페이지를 감쌈)
// 두 페이지를 오갈 때는 그대로 남아 있고, 다른 페이지로 가면 사라지면서 나갔다고 알린다
// 화면에서 막는 것은 안내용이고, 실제로는 백엔드 /workshop/presence가 팀원이 아니면 403으로 막는다

const BEAT_MS = 10_000; // 이 간격으로 알리면서 다른 팀원 소식도 받음

export function TeamGate({ page, children }: { page: string; children: ReactNode }) {
  const { memberId, role, stacks, error, loadMember, enter } = usePresenceStore();
  const isMember = typeof memberId === "number";
  // 역할을 고르지 않고 작업장 주소로 바로 오면 아직 라운지에 있는 것으로 본다
  const place: Place = page === "/workshop" && role ? "workshop" : "lounge";

  useEffect(() => {
    if (!isMember) return;
    window.addEventListener("pagehide", leaveTeamNow);
    return () => {
      window.removeEventListener("pagehide", leaveTeamNow);
      void leaveTeam();
    };
  }, [isMember]);

  useEffect(() => {
    if (!isMember) return;
    const beat = () => void enter(place);
    // 다른 탭에서 돌아오거나 뒤로 가기로 되살아나면 바로 다시 알림
    const comeBack = () => {
      if (document.visibilityState === "visible") beat();
    };
    beat();
    const timer = setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", comeBack);
    window.addEventListener("pageshow", comeBack);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", comeBack);
      window.removeEventListener("pageshow", comeBack);
    };
  }, [isMember, place, role, stacks, enter]);

  if (isMember) {
    return (
      <>
        {error && <p role="alert" className="bg-muted/70 px-4 pt-3 text-center text-sm text-destructive">{error}</p>}
        {children}
      </>
    );
  }
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 bg-muted/70 p-6 text-center font-sans">
      {memberId === null ? (
        <p role="alert">팀원만 들어올 수 있어요.</p>
      ) : error ? (
        <>
          <p role="alert">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void loadMember()}>다시 시도</Button>
        </>
      ) : (
        <p role="status" className="text-muted-foreground">팀원인지 확인하는 중…</p>
      )}
    </main>
  );
}
