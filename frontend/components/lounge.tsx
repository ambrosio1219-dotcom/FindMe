"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "cn";

import { MEMBERS, TEAMS } from "@/components/lounge-members";

// [추가 12/22] 일반 사용자 라운지 (app/lounge/page.tsx). 관리자 사무실(agent-office.tsx)과 따로 있고, 로그인 없이 누구나 들어온다
// 가운데 3D 라운지에 캐릭터 18명, 오른쪽(좁은 화면은 아래)에 팀별 목록. 캐릭터·이름표·목록 어느 것을 눌러도 그 캐릭터의 팀과 역할이 보임

const Lounge3D = dynamic(() => import("@/components/lounge-3d").then((module) => module.Lounge3D), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">라운지를 불러오는 중…</p>
  ),
});

export function Lounge() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const toggle = (id: number) => setSelectedId((current) => (current === id ? null : id));

  return (
    <main className="flex-1 bg-muted/70 p-3 font-sans md:p-4">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-3 xl:h-[calc(100svh-6rem)] xl:min-h-[680px] xl:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="라운지" className="flex min-h-0 min-w-0 flex-col gap-3 p-2 md:p-4">
          <header>
            <h1 className="text-2xl font-bold">라운지</h1>
            <p className="text-sm text-muted-foreground">{MEMBERS.length}명이 함께 쓰는 공간이에요. 캐릭터를 누르면 팀과 역할이 보여요.</p>
          </header>
          {/* 좁은 화면에서는 가로로 밀어서 봄 */}
          <div className="min-h-0 flex-1 overflow-x-auto">
            <div className="relative isolate h-full min-h-[480px] min-w-[860px]">
              <Lounge3D
                onSelect={toggle}
                renderLabel={(member) => {
                  const selected = member.id === selectedId;
                  return (
                    <button
                      type="button"
                      tabIndex={-1} // 키보드로는 옆 목록에서 고름 (같은 단추를 두 번 지나지 않게)
                      aria-hidden="true"
                      onClick={() => toggle(member.id)}
                      className={cn(
                        "pointer-events-auto flex flex-col items-center rounded-lg border bg-background/90 px-1.5 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap shadow-sm",
                        selected && "border-link bg-background px-2.5 py-1.5 text-xs shadow-md ring-2 ring-link/40",
                      )}
                    >
                      {member.name}
                      {selected && (
                        <span className="font-normal text-muted-foreground">
                          {member.team} · {member.role}
                        </span>
                      )}
                    </button>
                  );
                }}
              />
            </div>
          </div>
        </section>

        <aside aria-label="라운지에 있는 캐릭터" className="flex min-h-0 flex-col gap-4 overflow-y-auto rounded-2xl border bg-background p-3 shadow-sm">
          {Object.entries(TEAMS).map(([team, { dot }]) => (
            <section key={team} aria-label={team}>
              <h2 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <span aria-hidden="true" className={cn("size-2.5 rounded-full", dot)} />
                {team}
              </h2>
              <ul className="mt-1.5 grid gap-1 sm:grid-cols-2 xl:grid-cols-1">
                {MEMBERS.filter((member) => member.team === team).map((member) => (
                  <li key={member.id}>
                    <button
                      type="button"
                      aria-pressed={member.id === selectedId}
                      onClick={() => toggle(member.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg border border-transparent px-2 py-1 text-left text-sm transition-colors hover:bg-accent",
                        member.id === selectedId && "border-link bg-info/50 hover:bg-info",
                      )}
                    >
                      <span className="font-semibold">{member.name}</span>
                      <span className="text-xs text-muted-foreground">{member.role}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </aside>
      </div>
    </main>
  );
}
