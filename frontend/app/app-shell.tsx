"use client";

// 모든 페이지가 같이 쓰는 틀: 맨 위 메뉴 줄, 맨 아래 푸터, 로그인 상태 확인, 로그인이 필요한 화면 막기 (app/layout.tsx가 감쌈)
// 로그인 상태는 zustand 스토어(lib/user-store.ts)에 두고 각 화면이 거기서 읽음
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, type User } from "@/lib/api";
import { leaveTeam, usePresenceStore } from "@/lib/presence-store";
import { useUserStore } from "@/lib/user-store";
import { LoginScreen } from "@/components/login-screen";
import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";
import { TeamGate } from "@/components/team-gate";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const user = useUserStore((state) => state.user);
  const setUser = useUserStore((state) => state.setUser);
  const memberId = usePresenceStore((state) => state.memberId);
  const loadMember = usePresenceStore((state) => state.loadMember);
  const resetTeam = usePresenceStore((state) => state.reset);
  const [logoutError, setLogoutError] = useState("");
  const email = user?.email;
  useEffect(() => {
    api<User>("/me").then(setUser, () => setUser(null));
  }, [setUser]);
  // [추가 12/23] 로그인한 사람이 팀원인지 확인 (라운지·작업장 메뉴와 출입). 로그아웃하면 고른 스택까지 지움
  useEffect(() => {
    if (user === undefined) return;
    if (email) void loadMember();
    else resetTeam();
  }, [user, email, loadMember, resetTeam]);
  // 로그인한 채 로그인 화면에 오면 첫 화면으로 보냄
  useEffect(() => {
    if (user && path === "/login") router.replace(user.is_admin ? "/admin" : "/ai");
  }, [user, path, router]);

  const isTeamPage = path === "/lounge" || path === "/workshop";

  function moveTo(to: string) {
    if (to !== path) router.push(to); // 같은 주소가 방문 기록에 쌓이지 않게
  }

  async function logout() {
    setLogoutError("");
    try {
      if (isTeamPage) await leaveTeam(); // 로그아웃하면 알릴 수 없어서 먼저 나감
      await api("/logout", {});
      setUser(null);
      moveTo("/");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "로그아웃 오류");
    }
  }

  if (user === undefined) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background p-6 font-sans">
        <p role="status">로그인 상태 확인 중…</p>
      </main>
    );
  }

  // 로그인이 필요한 화면에 로그아웃 상태로 오면 그 주소에서 로그인 화면을 보여줌
  // [수정 12/21] /admin 아래 주소(/admin/persona 등)도 막음
  const needLogin = !user && (path === "/ai" || isTeamPage || path === "/admin" || path.startsWith("/admin/"));
  let content: ReactNode = children;
  if (isTeamPage) content = <TeamGate page={path}>{children}</TeamGate>;
  if (needLogin) content = <LoginScreen />;
  if (user && path === "/login") content = null; // 위 useEffect가 첫 화면으로 옮기는 중

  return (
    <div className="flex h-svh flex-col">
      <SiteNav user={user} isTeamMember={typeof memberId === "number"} page={needLogin ? "/login" : path} logoutError={logoutError} onMove={moveTo} onLogout={logout} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {content}
        <SiteFooter />
      </div>
    </div>
  );
}
