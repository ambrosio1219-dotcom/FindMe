import { create } from "zustand";
import type { User } from "@/lib/api";

// 로그인한 사용자 (undefined: 확인 중, null: 로그아웃 상태). app/app-shell.tsx가 /me로 채움
// 값은 브라우저에서만 바뀌고 서버에서는 늘 undefined라서, 요청마다 스토어를 따로 만들지 않아도 됨
type UserState = {
  user: User | null | undefined;
  setUser: (user: User | null) => void;
};

export const useUserStore = create<UserState>((set) => ({
  user: undefined,
  setUser: (user) => set({ user }),
}));
