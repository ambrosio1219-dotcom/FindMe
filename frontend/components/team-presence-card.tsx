"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";

import { MEMBERS } from "@/components/lounge-members";
import { roleOf, stackNames } from "@/components/workshop-roles";
import { api } from "@/lib/api";
import type { Presence, PresentMember } from "@/lib/presence-store";

// [추가 12/23] 관리자 사무실(agent-office.tsx) 왼쪽 위: 라운지·작업장에 지금 들어와 있는 팀원
// 10초마다 GET /workshop/presence(관리자만)를 다시 읽고, 누가 들어오거나 나가면 아래 줄에 알린다

const REFRESH_MS = 10_000;

function changeText(before: PresentMember[], after: PresentMember[]): string {
  const missing = (from: PresentMember[], to: PresentMember[]) =>
    from.filter((member) => !to.some(({ member_id }) => member_id === member.member_id)).map(({ name }) => `${name} 님`).join(", ");
  const entered = missing(after, before);
  const left = missing(before, after);
  return [entered && `${entered}이 들어왔어요`, left && `${left}이 나갔어요`].filter(Boolean).join(" · ");
}

export function TeamPresenceCard({ className }: { className?: string }) {
  const [{ members, notice }, setView] = useState<{ members: PresentMember[] | null; notice: string }>({ members: null, notice: "" });
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      api<Presence>("/workshop/presence")
        .then((data) => {
          if (!active) return;
          setError(false);
          // 처음 읽은 것은 알리지 않고, 바뀐 것이 없으면 마지막 알림을 그대로 둠
          setView((view) => ({ members: data.members, notice: (view.members && changeText(view.members, data.members)) || view.notice }));
        })
        .catch(() => {
          if (active) setError(true);
        });
    void refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <section aria-label="접속 중인 팀원" className={className}>
      <h2 className="flex items-center justify-between text-sm font-semibold">
        접속 중인 팀원
        <span className="text-xs text-muted-foreground">{members ? `${members.length} / ${MEMBERS.length}` : "…"}</span>
      </h2>
      {error ? (
        <p className="mt-1 text-xs text-destructive">접속 상태를 불러오지 못했어요.</p>
      ) : members?.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">지금은 아무도 없어요.</p>
      ) : (
        <ul className="mt-1.5 grid gap-1">
          {members?.map((member) => (
            <li key={member.member_id} className="flex items-center gap-2 text-xs">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-500" />
              <span className="font-semibold">{member.name}</span>
              <span className="ml-auto truncate text-muted-foreground">
                {member.place === "workshop" ? "작업장" : "라운지"}
                {member.role && ` · ${roleOf(member.role).name}`}
                {member.stacks.length > 0 && ` · ${stackNames(member.stacks)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className={cn("text-xs text-link", notice && "mt-1.5")}>{notice}</p>
    </section>
  );
}
