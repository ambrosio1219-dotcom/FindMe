"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "cn";

import { MEMBERS } from "@/components/lounge-members";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROOMS, occupantsOf, type Occupant } from "@/components/workshop-rooms";
import { stackOf } from "@/components/workshop-stacks";
import { usePresenceStore, type PresentMember } from "@/lib/presence-store";

// [추가 12/23] 작업장 (app/workshop/page.tsx): 프로젝트실 4개의 3D 장면, 오른쪽(좁은 화면은 아래)에 방별 구성원 목록
// 라운지에서 고른 스택으로 역할이 정해지고, 방마다 AI가 나머지 자리를 채운다 (workshop-rooms.ts occupantsOf)
// [수정 12/23] 가운데 내 자리와 픽셀 그림을 없애고, 5명 모두 같은 크기의 자리에 앉는 3D 장면으로 바꿈
// 팀원은 작업장에 들어와 있는 동안만 자기 자리에 나타난다. 할 일은 프로젝트가 정해지면 넣을 자리

const Workshop3D = dynamic(() => import("@/components/workshop-3d").then((module) => module.Workshop3D), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 flex items-center justify-center text-sm text-stone-600">작업장을 불러오는 중…</p>
  ),
});

// 처음 열 때만 장면 가운데가 보이게 함. 컴포넌트 밖에 두어야 다시 그릴 때마다 되돌아가지 않음
function showCenter(element: HTMLDivElement | null) {
  if (element) element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
}

export function Workshop() {
  const { memberId, stack, members } = usePresenceStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const toggle = (id: number) => setSelectedId((current) => (current === id ? null : id));

  if (!stack || !members.some((member) => member.member_id === memberId)) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 bg-muted/70 p-6 text-center font-sans">
        {stack ? (
          <p role="status" className="text-muted-foreground">작업장을 불러오는 중…</p>
        ) : (
          <>
            <p>라운지에서 기술 스택을 먼저 골라 주세요.</p>
            <Button asChild size="sm">
              <Link href="/lounge">라운지로 가기</Link>
            </Button>
          </>
        )}
      </main>
    );
  }
  // 방금 들어온 것과 고른 스택은 서버 답을 기다리지 않고 바로 보여 줌
  const present = members.map((member): PresentMember => (member.member_id === memberId ? { ...member, place: "workshop", stack } : member));
  const occupants = ROOMS.map((room) => occupantsOf(room, present));
  const nameOf = ({ member }: Occupant) => (member ? `${member.name}${member.member_id === memberId ? " (나)" : ""}` : "AI");

  return (
    <main className="flex-1 bg-muted/70 p-3 font-sans md:p-4">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-3 xl:h-[calc(100svh-6rem)] xl:min-h-[680px] xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label="작업장 도면" className="flex min-h-0 min-w-0 flex-col gap-3 p-2 md:p-4">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold">
                작업장
                <Badge variant="secondary">접속 {members.length} / {MEMBERS.length}</Badge>
              </h1>
              <p className="text-sm text-muted-foreground">고른 스택의 역할은 내가, 나머지 세 역할은 AI가 맡아요.</p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/lounge">
                <ArrowLeft aria-hidden="true" />
                라운지에서 스택 바꾸기
              </Link>
            </Button>
          </header>
          {/* 좁은 화면에서는 가운데부터 보이고 가로로 밀어서 봄 */}
          <div ref={showCenter} className="min-h-0 flex-1 overflow-x-auto rounded-2xl border bg-linear-to-b from-[#fffdf8] to-[#f4ece0]">
            {/* 화면 읽기 프로그램에는 옆 목록이 같은 내용을 알려 주므로 장면 전체를 숨긴다 */}
            <div aria-hidden="true" className="relative isolate aspect-8/5 h-full w-full min-w-[900px] xl:aspect-auto">
              <Workshop3D
                occupants={occupants}
                selectedId={selectedId}
                onSelect={toggle}
                renderSign={(room) => (
                  <span
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-bold whitespace-nowrap shadow-md",
                      room.id === selectedId && "border-link ring-2 ring-link/50",
                    )}
                  >
                    <span className={cn("size-2 rounded-full", room.dot)} />
                    {room.name}
                  </span>
                )}
                renderLabel={(occupant) => (
                  <span
                    className={cn(
                      "block rounded-md border px-1.5 py-0.5 text-center text-[10px] leading-tight font-bold whitespace-nowrap shadow-sm 2xl:text-[11px]",
                      !occupant.member
                        ? "border-slate-500/50 bg-slate-100 text-slate-900"
                        : occupant.member.member_id === memberId
                          ? "border-emerald-700 bg-emerald-50 text-emerald-950"
                          : "border-amber-900/40 bg-amber-50 text-stone-900",
                    )}
                  >
                    {nameOf(occupant)} · {occupant.role.code}
                    <span className="block font-medium">{occupant.role.label}</span>
                  </span>
                )}
              />
            </div>
          </div>
        </section>

        <aside aria-label="방별 구성원" className="grid min-h-0 content-start gap-3 overflow-y-auto rounded-2xl border bg-background p-3 shadow-sm sm:grid-cols-2 xl:grid-cols-1">
          {ROOMS.map((room, index) => (
            <section
              key={room.id}
              aria-label={room.name}
              className={cn("rounded-xl border p-2", room.id === selectedId && "border-link bg-info/50 ring-2 ring-link/20")}
            >
              <button
                type="button"
                aria-pressed={room.id === selectedId}
                onClick={() => toggle(room.id)}
                className="flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left text-sm font-semibold transition-colors hover:bg-accent"
              >
                <span aria-hidden="true" className={cn("size-2.5 rounded-full", room.dot)} />
                {room.name}
              </button>
              <ul className="mt-1 grid gap-0.5 px-1 text-xs">
                {occupants[index].map((occupant, seat) => (
                  <li key={seat} className="flex min-h-6 items-center justify-between gap-2">
                    <span className="shrink-0">
                      <span className="font-semibold">{occupant.role.code}</span> <span className="text-muted-foreground">{occupant.role.label}</span>
                    </span>
                    {occupant.member?.stack ? (
                      <span className="text-right">
                        <span className="font-semibold">{nameOf(occupant)}</span> <span className="text-muted-foreground">{stackOf(occupant.member.stack).name}</span>
                      </span>
                    ) : (
                      <Badge variant="secondary">AI</Badge>
                    )}
                  </li>
                ))}
              </ul>
              {present
                .filter(({ member_id, place }) => place === "lounge" && room.memberIds.includes(member_id))
                .map((member) => (
                  <p key={member.member_id} className="mt-1 px-1 text-xs text-muted-foreground">{member.name} 님은 라운지에 있어요</p>
                ))}
            </section>
          ))}
        </aside>
      </div>
    </main>
  );
}
