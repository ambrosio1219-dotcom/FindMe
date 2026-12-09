"use client";

import { AdminDashboard } from "@/components/admin-dashboard";
import { useUserStore } from "@/lib/user-store";

// 로그인한 사용자만 들어옴 (로그아웃 상태면 app/app-shell.tsx가 로그인 화면을 대신 보여줌)
export default function AdminPage() {
  const user = useUserStore((state) => state.user);
  return user?.is_admin ? (
    <AdminDashboard email={user.email} />
  ) : (
    <main className="flex flex-1 items-center justify-center bg-background p-6 font-sans">
      <p>관리자만 볼 수 있는 화면입니다.</p>
    </main>
  );
}
