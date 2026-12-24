"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, Hammer } from "lucide-react";
import { cn } from "cn";

import { GoogleLink } from "@/components/google-link";
import { MEMBERS } from "@/components/lounge-members";
import { Button } from "@/components/ui/button";
import { ROLES, STACK_NAMES, roleOf, stackNames } from "@/components/workshop-roles";
import { usePresenceStore } from "@/lib/presence-store";

// [추가 12/22] 라운지 (app/lounge/page.tsx). 관리자 사무실(agent-office.tsx)과 따로 있음
// [수정 12/23] 팀원 5명만 쓰는, 작업장에서 맡을 일을 고르는 곳으로 바꿈
// [수정 12/24] 캐릭터 6명 = 역할. 캐릭터·이름표·목록 어느 것을 눌러도 그 역할을 고르고, 목록에서 그 역할의 스택을 여러 개 고름. 역할을 골라야 작업장에 들어감
// 팀원 캐릭터는 들어와 있는 동안만 한가운데 카펫에 보임 (작업장에 간 팀원은 목록에만)

const Lounge3D = dynamic(() => import("@/components/lounge-3d").then((module) => module.Lounge3D), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">라운지를 불러오는 중…</p>
  ),
});

export function Lounge() {
  const { memberId, role: roleId, stacks, members, setRole, toggleStack } = usePresenceStore();
  const selected = roleId && roleOf(roleId);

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
                  ? `내 역할: ${selected.name} · 스택: ${stackNames(stacks) || "아직 안 고름 (목록에서 여러 개 고를 수 있어요)"}`
                  : "오늘 맡을 역할을 고르면 작업장에 들어갈 수 있어요."}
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
                역할을 먼저 고르세요
              </Button>
            )}
          </header>
          {/* 좁은 화면에서는 가로로 밀어서 봄 */}
          <div className="min-h-0 flex-1 overflow-x-auto">
            <div className="relative isolate h-full min-h-[480px] min-w-[860px]">
              <Lounge3D
                members={members.filter((member) => member.place === "lounge")}
                onSelect={(role) => setRole(role.id)}
                renderRole={(role) => (
                  <button
                    type="button"
                    tabIndex={-1} // 키보드로는 옆 목록에서 고름 (같은 단추를 두 번 지나지 않게)
                    aria-hidden="true"
                    onClick={() => setRole(role.id)}
                    className={cn(
                      "pointer-events-auto flex items-center gap-1.5 rounded-lg border bg-background/90 px-2.5 py-1 text-sm leading-tight font-bold whitespace-nowrap shadow-sm",
                      role.id === roleId && "border-link bg-background shadow-md ring-2 ring-link/40",
                    )}
                  >
                    <span className={cn("size-2 rounded-full", role.dot)} />
                    {role.name}
                    {role.id === roleId && stacks.length > 0 && <span className="text-xs font-semibold text-link">스택 {stacks.length}</span>}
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

        <aside aria-label="팀원과 역할" className="flex min-h-0 flex-col gap-4 overflow-y-auto rounded-2xl border bg-background p-3 shadow-sm">
          <section aria-label="접속 중인 팀원">
            <h2 className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              접속 중인 팀원
              <span>{members.length} / {MEMBERS.length}</span>
            </h2>
            <ul className="mt-1.5 grid gap-1">
              {members.map((member) => (
                <li key={member.member_id} className="flex flex-wrap items-center gap-x-2 px-2 text-sm">
                  <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
                  <span className="font-semibold">{member.name}{member.member_id === memberId && " (나)"}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {member.place === "workshop" ? "작업장" : "라운지"}
                    {member.role && ` · ${roleOf(member.role).name}`}
                  </span>
                  {member.stacks.length > 0 && <span className="w-full pl-4 text-xs text-muted-foreground">{stackNames(member.stacks)}</span>}
                </li>
              ))}
            </ul>
          </section>
          <section aria-label="역할과 스택">
            <h2 className="text-xs font-semibold text-muted-foreground">역할</h2>
            <ul className="mt-1.5 grid gap-1.5">
              {ROLES.map((role) => {
                const picked = role.id === roleId;
                return (
                  <li key={role.id} className={cn("rounded-xl border", picked && "border-link bg-info/50 ring-2 ring-link/20")}>
                    <button
                      type="button"
                      aria-pressed={picked}
                      onClick={() => setRole(role.id)}
                      className={cn("flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors", !picked && "hover:bg-accent")}
                    >
                      <span aria-hidden="true" className={cn("size-2.5 rounded-full", role.dot)} />
                      <span className="font-semibold">{role.name}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{role.duty}</span>
                    </button>
                    {picked && (
                      <div className="px-2.5 pb-2.5">
                        <p id="stack-hint" className="text-xs text-muted-foreground">쓸 스택을 모두 고르세요 (여러 개 가능)</p>
                        <div role="group" aria-labelledby="stack-hint" className="mt-1.5 flex flex-wrap gap-1.5">
                          {role.stacks.map((id) => {
                            const on = stacks.includes(id);
                            return (
                              <button
                                key={id}
                                type="button"
                                aria-pressed={on}
                                onClick={() => toggleStack(id)}
                                className={cn(
                                  "flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-accent",
                                  on && "border-link bg-link text-background hover:bg-link/90",
                                )}
                              >
                                {on && <Check aria-hidden="true" className="size-3" />}
                                {STACK_NAMES[id]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
