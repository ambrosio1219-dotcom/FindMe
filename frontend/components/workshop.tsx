"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "cn";

import { MEMBERS } from "@/components/lounge-members";
import { MemberName, PlaceBadge } from "@/components/member-tag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkshopSidebar } from "@/components/workshop-chat";
import { ROOMS, occupantsOf } from "@/components/workshop-rooms";
import { stackNames } from "@/components/workshop-roles";
import { usePresenceStore, type PresentMember } from "@/lib/presence-store";

// [추가 12/23] 작업장 (app/workshop/page.tsx): 프로젝트실 4개의 3D 장면, 오른쪽(좁은 화면은 아래)에 방별 구성원 목록
// 라운지에서 고른 역할을 맡고, 방마다 AI가 나머지 자리를 채운다 (workshop-rooms.ts occupantsOf)
// [수정 12/23] 가운데 내 자리와 픽셀 그림을 없애고, 5명 모두 같은 크기의 자리에 앉는 3D 장면으로 바꿈
// [수정 12/24] 오른쪽 칸을 팀 채팅과 구성원 목록 탭으로 바꿈 (components/workshop-chat.tsx)
// [수정 12/24] 홈페이지·라운지와 같은 바탕·카드로 맞추고, 장면이 화면 너비에 맞게 줄어들어 가로로 밀지 않음 (좁으면 AI 이름표를 숨김)
// 팀원은 작업장에 들어와 있는 동안만 자기 자리에 나타난다. 할 일은 프로젝트가 정해지면 넣을 자리

const Workshop3D = dynamic(() => import("@/components/workshop-3d").then((module) => module.Workshop3D), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">작업장을 불러오는 중…</p>
  ),
});

export function Workshop() {
  const { memberId, role, stacks, members } = usePresenceStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const toggle = (id: number) => setSelectedId((current) => (current === id ? null : id));

  if (!role || !members.some((member) => member.member_id === memberId)) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center font-sans">
        {role ? (
          <p role="status" className="text-muted-foreground">작업장을 불러오는 중…</p>
        ) : (
          <>
            <p>라운지에서 역할을 먼저 골라 주세요.</p>
            <Button asChild size="sm">
              <Link href="/lounge">라운지로 가기</Link>
            </Button>
          </>
        )}
      </main>
    );
  }
  // 방금 들어온 것과 고른 역할·스택은 서버 답을 기다리지 않고 바로 보여 줌
  const present = members.map((member): PresentMember => (member.member_id === memberId ? { ...member, place: "workshop", role, stacks } : member));
  const occupants = ROOMS.map((room) => occupantsOf(room, present));

  return (
    <main className="flex-1 px-4 py-6 font-sans md:px-8">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-4 xl:h-[calc(100svh-7rem)] xl:min-h-[680px] xl:grid-cols-[minmax(0,1fr)_18rem] xl:grid-rows-[auto_minmax(0,1fr)]">
        <header className="flex flex-wrap items-center justify-between gap-3 xl:col-span-2">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold">
              작업장
              <Badge variant="secondary">접속 {members.length} / {MEMBERS.length}</Badge>
            </h1>
            <p className="text-sm text-muted-foreground">고른 역할은 내가, 나머지 자리는 AI가 맡아요.</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/lounge">
              <ArrowLeft aria-hidden="true" />
              라운지에서 역할 바꾸기
            </Link>
          </Button>
        </header>

        {/* 화면 읽기 프로그램에는 옆 목록이 같은 내용을 알려 주므로 장면 전체를 숨긴다 */}
        <div aria-hidden="true" className="relative isolate aspect-4/3 min-h-0 overflow-hidden rounded-md border bg-muted md:aspect-8/5 xl:aspect-auto">
          <Workshop3D
            occupants={occupants}
            selectedId={selectedId}
            onSelect={toggle}
            renderSign={(room) => (
              <span
                className={cn(
                  "flex items-center gap-1 rounded-full border bg-background px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-sm md:gap-1.5 md:px-2.5 md:py-1 md:text-xs",
                  room.id === selectedId && "border-link ring-2 ring-link/40",
                )}
              >
                <span className={cn("size-1.5 rounded-full md:size-2", room.dot)} />
                {room.name}
              </span>
            )}
            renderLabel={({ role: seatRole, member }) => (
              <span
                className={cn(
                  "block rounded-md border px-1.5 py-0.5 text-center text-[10px] leading-tight whitespace-nowrap shadow-sm 2xl:text-[11px]",
                  member ? "bg-background" : "bg-muted text-muted-foreground max-lg:hidden",
                )}
              >
                {member ? <MemberName name={member.name} isMe={member.member_id === memberId} /> : <span className="font-semibold">AI</span>}
                <span className="block">{seatRole.name}</span>
              </span>
            )}
          />
        </div>

        <WorkshopSidebar memberId={memberId}>
          {ROOMS.map((room, index) => (
            <section
              key={room.id}
              aria-label={room.name}
              className={cn("rounded-md border p-2", room.id === selectedId && "border-link bg-info/50 ring-2 ring-link/40")}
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
                    <span className="shrink-0 font-semibold">{occupant.role.name}</span>
                    {occupant.member ? (
                      <span className="text-right">
                        <MemberName name={occupant.member.name} isMe={occupant.member.member_id === memberId} />
                        {occupant.member.stacks.length > 0 && <span className="block text-muted-foreground">{stackNames(occupant.member.stacks)}</span>}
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
                  <p key={member.member_id} className="mt-1 flex items-center justify-between gap-2 border-t px-1 pt-1 text-xs">
                    <MemberName name={member.name} isMe={member.member_id === memberId} />
                    <PlaceBadge place={member.place} />
                  </p>
                ))}
            </section>
          ))}
        </WorkshopSidebar>
      </div>
    </main>
  );
}
