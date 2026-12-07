import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Search, UserRound } from "lucide-react";
import { api } from "./api";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Chat } from "./Chat";
import "./index.css";
import "./style.css";

// 메인 페이지 레이아웃: _docs/harness/frontend/메인페이지_와이어프레임.png (각 영역 내용은 아직 비어 있음)
function MainPage({ onLoginClick, onHomeClick }: { onLoginClick: () => void; onHomeClick: () => void }) {
  return (
    <div className="grid min-h-svh grid-cols-[5fr_1fr] grid-rows-[auto_1fr_auto] gap-4 bg-background p-4 font-sans">
      {/* 2줄 격자: 윗줄 가운데 FindMe!(홈), 아랫줄 로그인 + 검색창 */}
      <header className="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-2 py-8 pl-8">
        <Button
          variant="ghost"
          className="col-start-2 h-auto justify-self-center text-4xl font-extrabold"
          aria-label="FindMe! 홈으로"
          onClick={onHomeClick}
        >
          FindMe!
        </Button>
        <Button variant="ghost" className="h-auto flex-col gap-1 py-2" onClick={onLoginClick}>
          <UserRound className="size-10" aria-hidden="true" />
          로그인
        </Button>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input type="search" placeholder="검색" aria-label="검색" className="h-12 rounded-xl pl-10" />
        </div>
      </header>
      <aside className="rounded-md border" />
      <main className="rounded-md border" />
      <aside className="rounded-md border" />
      <footer className="col-span-2 h-24 rounded-md border" />
    </div>
  );
}

function App() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    api<{ email: string }>("/me").then((user) => setEmail(user.email), () => setEmail(null));
  }, []);
  // 브라우저 뒤로/앞으로 가기를 누르면 주소에 맞는 화면으로 바꿈
  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function moveTo(to: string) {
    if (to === window.location.pathname) return; // 같은 주소가 방문 기록에 쌓이지 않게
    window.history.pushState(null, "", to);
    setPath(to);
  }

  function handleLogin(email: string) {
    // 주소를 /로 되돌려 두어야 로그아웃했을 때 메인 페이지가 나옴
    window.history.replaceState(null, "", "/");
    setPath("/");
    setEmail(email);
  }

  if (email === undefined) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background p-6 font-sans">
        <p role="status">로그인 상태 확인 중…</p>
      </main>
    );
  }
  if (!email && path === "/login") {
    return (
      <main className="flex min-h-svh w-full items-center justify-center bg-background p-6 font-sans md:p-10">
        <div className="w-full max-w-sm">
          <Button variant="ghost" size="sm" className="mb-4" onClick={() => moveTo("/")}>
            <ArrowLeft aria-hidden="true" />
            메인으로
          </Button>
          <LoginForm onLogin={handleLogin} />
        </div>
      </main>
    );
  }
  if (!email) return <MainPage onLoginClick={() => moveTo("/login")} onHomeClick={() => moveTo("/")} />;
  return <Chat email={email} onLogout={() => setEmail(null)} />;
}

createRoot(document.getElementById("root")!).render(<App />);
