"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Hammer } from "lucide-react";
import { cn } from "cn";

import { GoogleLink } from "@/components/google-link";
import { MEMBERS } from "@/components/lounge-members";
import { Button } from "@/components/ui/button";
import { STACK_GROUPS, stackOf, teamRoles } from "@/components/workshop-stacks";
import { usePresenceStore } from "@/lib/presence-store";

// [추가 12/22] 라운지 (app/lounge/page.tsx). 관리자 사무실(agent-office.tsx)과 따로 있음
// [수정 12/23] 팀원 5명만 쓰는 스택 고르는 곳으로 바꿈: 캐릭터 18명 = 기술 스택. 캐릭터·이름표·목록 어느 것을 눌러도 그 스택을 고르고, 골라야 작업장에 들어감
// 팀원 캐릭터는 들어와 있는 동안만 앞쪽 가운데 카펫에 보임 (작업장에 간 팀원은 목록에만)

const Lounge3D = dynamic(() => import("@/components/lounge-3d").then((module) => module.Lounge3D), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">라운지를 불러오는 중…</p>
  ),
});

export function Lounge() {
  const { memberId, stack: selectedId, members, setStack } = usePresenceStore();
  const selected = selectedId && stackOf(selectedId);

  return (
    <main className="flex-1 bg-muted/70 p-3 font-sans md:p-4">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-3 xl:h-[calc(100svh-6rem)] xl:min-h-[680px] xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label="라운지" className="flex min-h-0 min-w-0 flex-col gap-3 p-2 md:p-4">
          <GoogleLink />
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">라운지</h1>
              <p role="status" className="text-sm text-muted-foreground">
                {selected
                  ? `고른 스택: ${selected.name} · 내 역할: ${teamRoles(selected.id).mine.label}(${selected.group.role}) · 나머지 세 역할은 AI가 채워요.`
                  : "오늘 맡을 기술 스택을 고르면 작업장에 들어갈 수 있어요."}
              </p>
            </div>
            {selected ? (
              <Button asChild size="sm">
                <Link href="/workshop">
                  <Hammer aria-hidden="true" />
                  작업장 들어가기
                </Link>
              </Button>
            ) : (
              <Button size="sm" disabled>
                <Hammer aria-hidden="true" />
                스택을 먼저 고르세요
              </Button>
            )}
          </header>
          {/* 좁은 화면에서는 가로로 밀어서 봄 */}
          <div className="min-h-0 flex-1 overflow-x-auto">
            <div className="relative isolate h-full min-h-[480px] min-w-[860px]">
              <Lounge3D
                members={members.filter((member) => member.place === "lounge")}
                onSelect={(stack) => setStack(stack.id)}
                renderStack={(stack) => (
                  <button
                    type="button"
                    tabIndex={-1} // 키보드로는 옆 목록에서 고름 (같은 단추를 두 번 지나지 않게)
                    aria-hidden="true"
                    onClick={() => setStack(stack.id)}
                    className={cn(
                      "pointer-events-auto rounded-lg border bg-background/90 px-1.5 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap shadow-sm",
                      stack.id === selectedId && "border-link bg-background px-2.5 py-1 text-xs shadow-md ring-2 ring-link/40",
                    )}
                  >
                    {stack.name}
                  </button>
                )}
                renderMember={(member) => (
                  <span
                    aria-hidden="true"
                    className="flex items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-50 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-emerald-950 shadow-md"
                  >
                    <span className="size-1.5 rounded-full bg-emerald-500" />
                    {member.name}
                    {member.member_id === memberId && " (나)"}
                  </span>
                )}
              />
            </div>
          </div>
        </section>

        <aside aria-label="팀원과 기술 스택" className="flex min-h-0 flex-col gap-4 overflow-y-auto rounded-2xl border bg-background p-3 shadow-sm">
          <section aria-label="접속 중인 팀원">
            <h2 className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              접속 중인 팀원
              <span>{members.length} / {MEMBERS.length}</span>
            </h2>
            <ul className="mt-1.5 grid gap-1">
              {members.map((member) => (
                <li key={member.member_id} className="flex items-center gap-2 px-2 text-sm">
                  <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
                  <span className="font-semibold">{member.name}{member.member_id === memberId && " (나)"}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {member.place === "workshop" ? "작업장" : "라운지"}
                    {member.stack && ` · ${stackOf(member.stack).name}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          {STACK_GROUPS.map((group) => (
            <section key={group.name} aria-label={group.name}>
              <h2 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <span aria-hidden="true" className={cn("size-2.5 rounded-full", group.dot)} />
                {group.name}
                <span className="ml-auto font-normal">{group.role} {teamRoles(group.stacks[0].id).mine.label}</span>
              </h2>
              <ul className="mt-1.5 grid grid-cols-2 gap-1">
                {group.stacks.map((stack) => (
                  <li key={stack.id}>
                    <button
                      type="button"
                      aria-pressed={stack.id === selectedId}
                      onClick={() => setStack(stack.id)}
                      className={cn(
                        "w-full rounded-lg border px-2 py-1 text-left text-sm font-semibold transition-colors hover:bg-accent",
                        stack.id === selectedId && "border-link bg-info/50 ring-2 ring-link/20 hover:bg-info",
                      )}
                    >
                      {stack.name}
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
