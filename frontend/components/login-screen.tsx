"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { User } from "@/lib/api";
import { useUserStore } from "@/lib/user-store";
import { BrandMark } from "@/components/brand-mark";
import { LoginCodeForm } from "@/components/login-code-form";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";

// 로그인 화면: /login, 그리고 로그아웃 상태로 /ai·/admin에 왔을 때 그 주소에서 보여줌
export function LoginScreen() {
  const router = useRouter();
  const setUser = useUserStore((state) => state.setUser);
  const [isFirstLogin, setIsFirstLogin] = useState(false); // [추가 12/23] 최초 로그인(이메일 코드) 화면을 볼 때
  function handleLogin(loggedIn: User) {
    setUser(loggedIn);
    // 관리자는 관리자 화면으로, 그 외 사용자는 FindMe AI 화면으로
    router.replace(loggedIn.is_admin ? "/admin" : "/ai");
  }
  return (
    // GitHub 로그인 화면처럼 위에 로고, 가운데 폼, 아래 메인으로 버튼
    <main className="flex flex-1 items-center justify-center bg-background p-6 font-sans md:p-10">
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <BrandMark className="size-12" />
        {isFirstLogin ? (
          <LoginCodeForm onLogin={handleLogin} onBack={() => setIsFirstLogin(false)} />
        ) : (
          <LoginForm onLogin={handleLogin} onFirstLogin={() => setIsFirstLogin(true)} className="w-full" />
        )}
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <ArrowLeft aria-hidden="true" />
            메인으로
          </Link>
        </Button>
      </div>
    </main>
  );
}
