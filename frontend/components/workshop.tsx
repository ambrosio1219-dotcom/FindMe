"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "cn";

import { MEMBERS } from "@/components/lounge-members";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkshopFloor } from "@/components/workshop-floor";
import { ROOMS, roomMemberId } from "@/components/workshop-rooms";
import { stackOf, teamRoles, type StackId } from "@/components/workshop-stacks";
import { usePresenceStore, type PresentMember } from "@/lib/presence-store";

// [추가 12/23] 작업장 (app/workshop/page.tsx): 가운데 도면, 오른쪽(좁은 화면은 아래)에 방별 구성원 목록
// 가운데는 로그인한 사람. 라운지에서 고른 스택으로 내 역할이 정해지고 AI 3명이 나머지 역할을 채운다 (workshop-stacks.ts teamRoles)
// 다른 팀원은 작업장에 들어와 있는 동안만 자기 방에 나타난다. 할 일은 프로젝트가 정해지면 넣을 자리

// 처음 열 때만 도면 가운데(내 자리)가 보이게 함. 컴포넌트 밖에 두어야 다시 그릴 때마다 되돌아가지 않음
function showCenter(element: HTMLDivElement | null) {
  if (element) element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
}

export function Workshop() {
  const { memberId, stack, members } = usePresenceStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const toggle = (id: number) => setSelectedId((current) => (current === id ? null : id));

  const mine = members.find((member) => member.member_id === memberId);
  if (!stack || !mine) {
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
  const me: PresentMember = { ...mine, stack }; // 방금 고른 스택은 서버 답을 기다리지 않고 바로 보여 줌
  const inWorkshop = members.filter((member) => member.place === "workshop");

  return (
    <main className="flex-1 bg-muted/70 p-3 font-sans md:p-4">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label="작업장 도면" className="flex min-w-0 flex-col gap-3 p-2 md:p-4">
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
          <div ref={showCenter} className="overflow-x-auto">
            <WorkshopFloor me={me} members={inWorkshop} selectedId={selectedId} onSelect={toggle} />
          </div>
        </section>

        <aside aria-label="방별 구성원" className="grid content-start gap-3 rounded-2xl border bg-background p-3 shadow-sm sm:grid-cols-2 xl:grid-cols-1">
          <section aria-label="내 자리" className="rounded-xl border border-emerald-600/50 bg-muted/60 p-2">
            <h2 className="px-1 text-sm font-semibold">내 자리</h2>
            <Crew name={`${me.name} (나)`} stack={stack} />
          </section>
          {ROOMS.map((room) => {
            const id = roomMemberId(room, me.member_id);
            const member = members.find(({ member_id }) => member_id === id);
            return (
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
                {member?.place === "workshop" && member.stack ? (
                  <Crew name={member.name} stack={member.stack} />
                ) : (
                  <p className="mt-1 px-1 text-xs text-muted-foreground">{member ? `${member.name} 님은 라운지에 있어요` : "비어 있음"}</p>
                )}
              </section>
            );
          })}
        </aside>
      </div>
    </main>
  );
}

// 팀원 한 명과 그 팀원의 AI 3명
function Crew({ name, stack }: { name: string; stack: StackId }) {
  const { mine, ai } = teamRoles(stack);
  return (
    <ul className="mt-1 grid gap-0.5 px-1 text-xs">
      {[mine, ...ai].map((role) => (
        <li key={role.code} className="flex items-center justify-between gap-2">
          <span>
            <span className="font-semibold">{role.code}</span> <span className="text-muted-foreground">{role.label}</span>
          </span>
          {role === mine ? (
            <span className="text-right">
              <span className="font-semibold">{name}</span> <span className="text-muted-foreground">{stackOf(stack).name}</span>
            </span>
          ) : (
            <Badge variant="secondary">AI</Badge>
          )}
        </li>
      ))}
    </ul>
  );
}
