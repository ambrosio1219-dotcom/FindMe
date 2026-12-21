"use client";

// 모든 페이지가 같이 쓰는 틀: 맨 위 메뉴 줄, 맨 아래 푸터, 로그인 상태 확인, 로그인이 필요한 화면 막기 (app/layout.tsx가 감쌈)
// 로그인 상태는 zustand 스토어(lib/user-store.ts)에 두고 각 화면이 거기서 읽음
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, type User } from "@/lib/api";
import { useUserStore } from "@/lib/user-store";
import { LoginScreen } from "@/components/login-screen";
import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const user = useUserStore((state) => state.user);
  const setUser = useUserStore((state) => state.setUser);
  const [logoutError, setLogoutError] = useState("");
  useEffect(() => {
    api<User>("/me").then(setUser, () => setUser(null));
  }, [setUser]);
  // 로그인한 채 로그인 화면에 오면 첫 화면으로 보냄
  useEffect(() => {
    if (user && path === "/login") router.replace(user.is_admin ? "/admin" : "/ai");
  }, [user, path, router]);

  function moveTo(to: string) {
    if (to !== path) router.push(to); // 같은 주소가 방문 기록에 쌓이지 않게
  }

  async function logout() {
    setLogoutError("");
    try {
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
  const needLogin = !user && (path === "/ai" || path === "/admin" || path.startsWith("/admin/"));
  let content: ReactNode = children;
  if (needLogin) content = <LoginScreen />;
  if (user && path === "/login") content = null; // 위 useEffect가 첫 화면으로 옮기는 중

  return (
    <div className="flex h-svh flex-col">
      <SiteNav user={user} page={needLogin ? "/login" : path} logoutError={logoutError} onMove={moveTo} onLogout={logout} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {content}
        <SiteFooter />
      </div>
    </div>
  );
}
