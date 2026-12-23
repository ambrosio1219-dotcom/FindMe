import type { Spot } from "@/components/office-motion";
import { ROLES, teamRoles, type Role } from "@/components/workshop-stacks";
import type { PresentMember } from "@/lib/presence-store";

// [추가 12/23] 작업장(app/workshop/page.tsx) 방 4개와 방마다 앉는 사람
// 우리 팀은 5명이 공동 운영(팀장 없음): 누가 로그인해도 팀원은 늘 같은 방의 같은 자리에 앉는다
// [수정 12/23] 가운데 내 자리를 없애고, 방마다 똑같은 자리 5개로 바꿈. 팀원이 없는 자리는 AI가 채워서 방마다 늘 5명이다
// 프로젝트가 정해지면 ROOMS의 name을 바꾼다. 사람은 lounge-members.ts의 번호로 가리킨다

// memberIds = 이 방에 앉는 팀원. 순서대로 SEATS의 앞 자리에 앉는다
export type WorkshopRoom = { id: number; name: string; memberIds: number[]; floor: string; dot: string };

export const ROOMS: WorkshopRoom[] = [
  { id: 1, name: "1팀 프로젝트실", memberIds: [9, 12], floor: "#c9dcb3", dot: "bg-lime-500" },
  { id: 2, name: "2팀 프로젝트실", memberIds: [10], floor: "#bedbec", dot: "bg-sky-400" },
  { id: 3, name: "3팀 프로젝트실", memberIds: [11], floor: "#f5d39f", dot: "bg-amber-400" },
  { id: 4, name: "4팀 프로젝트실", memberIds: [13], floor: "#d9c6eb", dot: "bg-violet-400" },
];

// 네 방이 같이 쓰는 자리 (방 가운데가 0, 0). 화면에는 앞줄 2명 · 뒷줄 3명이 엇갈려 보여서 이름표가 앞사람을 가리지 않는다
export const SEATS: Spot[] = [
  { x: -0.2, z: 2.45, heading: Math.PI / 2 }, // 앞줄 왼쪽
  { x: 2.45, z: -0.2, heading: 0 }, // 앞줄 오른쪽
  { x: -3.25, z: 2.05, heading: Math.PI / 2 }, // 뒷줄 왼쪽
  { x: -0.6, z: -0.6, heading: 0 }, // 뒷줄 가운데
  { x: 2.05, z: -3.25, heading: 0 }, // 뒷줄 오른쪽
];

export type Occupant = { role: Role; member?: PresentMember }; // member가 없으면 AI

const EXTRA_ROLE = ROLES.find(({ code }) => code === "DEV")!; // 네 역할이 다 찬 방의 남은 한 자리

// 방의 자리 5개에 앉은 사람 (SEATS 순서). AI는 그 방의 팀원이 맡지 않은 역할부터 채운다
export function occupantsOf(room: WorkshopRoom, members: PresentMember[]): Occupant[] {
  const seated = SEATS.map((_, seat): Occupant | null => {
    const member = members.find(({ member_id, place }) => member_id === room.memberIds[seat] && place === "workshop");
    return member?.stack ? { role: teamRoles(member.stack).mine, member } : null;
  });
  const rest = [...ROLES.filter((role) => !seated.some((occupant) => occupant?.role === role)), EXTRA_ROLE];
  return seated.map((occupant) => occupant ?? { role: rest.shift()! });
}
