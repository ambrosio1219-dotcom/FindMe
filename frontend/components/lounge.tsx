"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, ChevronRight, Hammer } from "lucide-react";
import { cn } from "cn";

import { GoogleLink } from "@/components/google-link";
import { MEMBERS } from "@/components/lounge-members";
import { MemberName, PlaceBadge } from "@/components/member-tag";
import { Button } from "@/components/ui/button";
import { ROLES, STACK_NAMES, roleOf, stackNames } from "@/components/workshop-roles";
import { usePresenceStore } from "@/lib/presence-store";

// [추가 12/22] 라운지 (app/lounge/page.tsx). 관리자 사무실(agent-office.tsx)과 따로 있음
// [수정 12/23] 팀원 5명만 쓰는, 작업장에서 맡을 일을 고르는 곳으로 바꿈
// [수정 12/24] 캐릭터 6명 = 역할. 캐릭터·이름표·목록 어느 것을 눌러도 그 역할을 고르고, 목록에서 그 역할의 스택을 여러 개 고름. 역할을 골라야 작업장에 들어감
// 팀원 캐릭터는 들어와 있는 동안만 한가운데 카펫에 보임 (작업장에 간 팀원은 목록에만)
// [수정 12/24] 홈페이지와 같은 바탕·카드로 맞추고, 위에 입장 순서(역할 → 스택 → 입장)를 둠
// 좁은 화면은 역할 목록과 입장 버튼이 먼저, 3D 장면은 그 아래에 화면 너비에 맞춰 나옴 (가로로 밀지 않음, 휴대폰에서는 팀원 이름표를 숨김)

const Lounge3D = dynamic(() => import("@/components/lounge-3d").then((module) => module.Lounge3D), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">라운지를 불러오는 중…</p>
  ),
});

export function Lounge() {
  const { memberId, role: roleId, stacks, members, setRole, toggleStack } = usePresenceStore();
  const selected = roleId && roleOf(roleId);
  const steps = [
    { label: "역할 선택", detail: selected?.name, done: !!selected },
    { label: "스택 선택", detail: stacks.length > 0 ? `${stacks.length}개` : "안 골라도 돼요", done: stacks.length > 0 },
    { label: "작업장 입장", detail: undefined, done: false },
  ];
  const current = steps.findIndex((step) => !step.done);

  return (
    <main className="flex-1 px-4 py-6 font-sans md:px-8">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-4 xl:h-[calc(100svh-7rem)] xl:min-h-[680px] xl:grid-cols-[minmax(0,1fr)_18rem] xl:grid-rows-[auto_minmax(0,1fr)_auto]">
        <div className="grid gap-4 xl:col-span-2">
          <GoogleLink />
          <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <h1 className="text-2xl font-semibold">라운지</h1>
              <p role="status" className="text-sm text-muted-foreground">
                {!selected
                  ? "역할을 고르면 작업장으로 이동할 수 있어요."
                  : stacks.length === 0
                    ? `내 역할: ${selected.name} · 쓸 스택을 고르거나 바로 작업장에 들어가세요.`
                    : `내 역할: ${selected.name} · 준비됐어요. 작업장에 들어가세요.`}
              </p>
            </div>
            <ol aria-label="입장 순서" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {steps.map(({ label, detail, done }, index) => (
                <li key={label} aria-current={index === current ? "step" : undefined} className="flex items-center gap-1.5">
                  {index > 0 && <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full border text-xs font-semibold text-muted-foreground",
                      index === current && "border-link text-link",
                      done && "border-link bg-link text-background",
                    )}
                  >
                    {done ? <Check className="size-3" /> : index + 1}
                  </span>
                  <span className={cn(index === current ? "font-semibold" : !done && "text-muted-foreground")}>
                    {label}
                    {done && <span className="sr-only"> 끝남</span>}
                  </span>
                  {detail && <span className="hidden text-xs text-muted-foreground sm:inline">{detail}</span>}
                </li>
              ))}
            </ol>
          </header>
        </div>

        <aside aria-labelledby="role-title" className="min-h-0 xl:col-start-2 xl:row-span-2 xl:row-start-2 xl:overflow-y-auto">
          <div className="rounded-md border">
            <h2 id="role-title" className="border-b px-4 py-3 text-sm font-semibold">역할 선택</h2>
            <ul className="grid gap-1.5 p-3">
              {ROLES.map((role) => {
                const picked = role.id === roleId;
                return (
                  <li key={role.id} className={cn("rounded-md border", picked && "border-link bg-info/50 ring-2 ring-link/40")}>
                    <button
                      type="button"
                      aria-pressed={picked}
                      onClick={() => setRole(role.id)}
                      className={cn("flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors", !picked && "hover:bg-accent")}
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
            <div className="border-t p-3">
              {selected ? (
                <Button asChild className="w-full">
                  <Link href="/workshop">
                    <Hammer aria-hidden="true" />
                    작업장 들어가기
                  </Link>
                </Button>
              ) : (
                <Button disabled className="w-full">
                  <Hammer aria-hidden="true" />
                  역할을 먼저 고르세요
                </Button>
              )}
            </div>
          </div>
        </aside>

        <section
          aria-label="라운지 장면"
          className="relative isolate aspect-4/3 min-h-0 overflow-hidden rounded-md border bg-muted md:aspect-video xl:col-start-1 xl:row-start-2 xl:aspect-auto"
        >
          <Lounge3D
            members={members.filter((member) => member.place === "lounge")}
            selectedId={roleId}
            onSelect={(role) => setRole(role.id)}
            renderRole={(role) => (
              <button
                type="button"
                tabIndex={-1} // 키보드로는 옆 목록에서 고름 (같은 단추를 두 번 지나지 않게)
                aria-hidden="true"
                onClick={() => setRole(role.id)}
                className={cn(
                  "pointer-events-auto flex items-center gap-1 rounded-md border bg-background px-1.5 py-0.5 text-[10px] leading-tight font-semibold whitespace-nowrap shadow-sm md:gap-1.5 md:px-2.5 md:py-1 md:text-sm",
                  role.id === roleId && "border-link ring-2 ring-link/40",
                )}
              >
                <span className={cn("size-1.5 rounded-full md:size-2", role.dot)} />
                {role.name}
                {role.id === roleId && stacks.length > 0 && <span className="hidden text-xs text-link md:inline">스택 {stacks.length}</span>}
              </button>
            )}
            renderMember={(member) => (
              <span aria-hidden="true" className="rounded-md border bg-background px-2 py-0.5 text-xs leading-tight shadow-sm max-md:hidden">
                <MemberName name={member.name} isMe={member.member_id === memberId} />
              </span>
            )}
          />
        </section>

        <section aria-labelledby="member-title" className="rounded-md border xl:col-start-1 xl:row-start-3">
          <h2 id="member-title" className="flex items-center justify-between border-b px-4 py-3 text-sm font-semibold">
            접속 중인 팀원
            <span className="text-xs text-muted-foreground">{members.length} / {MEMBERS.length}</span>
          </h2>
          <ul className="grid gap-x-6 gap-y-2 px-4 py-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
            {members.map((member) => (
              <li key={member.member_id} className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <MemberName name={member.name} isMe={member.member_id === memberId} />
                  <PlaceBadge place={member.place} />
                </span>
                {member.role && (
                  <span className="block pl-2.5 text-xs text-muted-foreground">
                    {roleOf(member.role).name}
                    {member.stacks.length > 0 && ` · ${stackNames(member.stacks)}`}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
