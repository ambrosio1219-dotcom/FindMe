import { MEMBERS } from "@/components/lounge-members";

// [추가 12/23] 작업장(app/workshop/page.tsx) 방 4개와 방을 맡은 팀원
// 우리 팀은 5명이 공동 운영(팀장 없음): 로그인한 사람은 가운데 자리, 나머지 4명은 방마다 한 명씩
// 프로젝트가 정해지면 ROOMS의 name을 바꾼다. 사람은 lounge-members.ts의 번호로 가리킨다

export type WorkshopRoom = { id: number; name: string; memberId: number; floor: string; dot: string };

export const ROOMS: WorkshopRoom[] = [
  { id: 1, name: "1팀 프로젝트실", memberId: 9, floor: "#c9dcb3", dot: "bg-lime-500" },
  { id: 2, name: "2팀 프로젝트실", memberId: 10, floor: "#bedbec", dot: "bg-sky-400" },
  { id: 3, name: "3팀 프로젝트실", memberId: 11, floor: "#f5d39f", dot: "bg-amber-400" },
  { id: 4, name: "4팀 프로젝트실", memberId: 13, floor: "#d9c6eb", dot: "bg-violet-400" },
];

// ROOMS에 없는 12번이 로그인하면 위 배정 그대로이고, 방을 맡은 사람이 로그인하면 그 방 자리를 12번이 채운다
// (다른 방은 누가 봐도 같은 자리)
const FLOATING_MEMBER_ID = 12;

export function roomMemberId(room: WorkshopRoom, meId: number): number {
  return room.memberId === meId ? FLOATING_MEMBER_ID : room.memberId;
}

export function hairOf(memberId: number): string {
  return MEMBERS.find(({ id }) => id === memberId)?.hair ?? "#a8a29e";
}
