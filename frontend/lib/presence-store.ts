import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RoleId, StackId } from "@/components/workshop-roles";
import { api } from "@/lib/api";

// [추가 12/23] 라운지·작업장에 누가 있는지와 내가 고른 역할·스택. 들어옴·나감은 components/team-gate.tsx가 알림
// 응답 모양: backend/spokes/workspace/workshop/use_cases/dtos/workshop_dto.py와 필드명 같음
export type Place = "lounge" | "workshop";
export type PresentMember = { member_id: number; name: string; place: Place; role: RoleId | null; stacks: StackId[] };
export type Presence = { members: PresentMember[] };

type PresenceState = {
  memberId: number | null | undefined; // 내 팀원 번호 (undefined: 확인 중, null: 팀원 아님)
  role: RoleId | null; // 역할과 스택은 새로고침해도 남도록 이 탭에만 저장 (탭을 닫거나 로그아웃하면 다시 고름)
  stacks: StackId[]; // 고른 역할 안에서 여러 개
  members: PresentMember[];
  error: string;
  loadMember: () => Promise<void>;
  setRole: (role: RoleId) => void;
  toggleStack: (stack: StackId) => void;
  enter: (place: Place) => Promise<void>;
  reset: () => void;
};

// 들어옴·나감이 뒤바뀌어 도착하지 않게 앞의 요청이 끝난 뒤에 보냄
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(send: () => Promise<T>): Promise<T> {
  const result = queue.then(send);
  queue = result.catch(() => undefined);
  return result;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "요청을 처리하지 못했습니다.");

export const usePresenceStore = create<PresenceState>()(
  persist(
    (set, get) => ({
      memberId: undefined,
      role: null,
      stacks: [],
      members: [],
      error: "",
      loadMember: async () => {
        set({ memberId: undefined, error: "" });
        try {
          set({ memberId: (await api<{ member_id: number | null }>("/workshop/me")).member_id });
        } catch (error) {
          set({ error: messageOf(error) });
        }
      },
      // 역할을 바꾸면 스택은 새로 고름. 이미 고른 역할을 다시 누르면 그대로 둠
      setRole: (role) => set((state) => (state.role === role ? state : { role, stacks: [] })),
      toggleStack: (stack) =>
        set(({ stacks }) => ({ stacks: stacks.includes(stack) ? stacks.filter((id) => id !== stack) : [...stacks, stack] })),
      enter: async (place) => {
        try {
          const { members } = await inOrder(() => api<Presence>("/workshop/presence", { place, role: get().role, stacks: get().stacks }));
          set({ members, error: "" });
        } catch (error) {
          set({ error: messageOf(error) });
        }
      },
      reset: () => set({ memberId: undefined, role: null, stacks: [], members: [], error: "" }),
    }),
    { name: "team-role", storage: createJSONStorage(() => sessionStorage), partialize: ({ role, stacks }) => ({ role, stacks }) },
  ),
);

// 나갔다고 알림. 실패해도 소식이 끊기면 백엔드가 알아서 빼므로 화면에 알리지 않음
export async function leaveTeam(): Promise<void> {
  await inOrder(() => api("/workshop/leave", {})).catch(() => undefined);
}

// 탭을 닫는 중에는 앞의 요청을 기다릴 수 없어서 바로 보냄
export function leaveTeamNow(): void {
  api("/workshop/leave", {}, { keepalive: true }).catch(() => undefined);
}
