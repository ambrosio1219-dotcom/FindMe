import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Search, UserRound } from "lucide-react";
import { api, type User } from "./api";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminPage } from "./Admin";
import { Chat } from "./Chat";
import "./index.css";
import "./style.css";

const MENU = [
  { path: "/", label: "메인" },
  { path: "/ai", label: "FindMe AI" },
  { path: "/admin", label: "관리자", adminOnly: true },
];

// 모든 페이지 맨 위에 똑같이 나오는 메뉴 (관리자 메뉴는 관리자에게만 보임)
function SiteNav({ user, page, logoutError, onMove, onLogout }: {
  user: User | null;
  page: string;
  logoutError: string;
  onMove: (to: string) => void;
  onLogout: () => void;
}) {
  return (
    <nav aria-label="사이트 메뉴" className="flex flex-wrap items-center gap-1 border-b bg-background px-4 py-2 font-sans">
      {MENU.filter((item) => !item.adminOnly || user?.is_admin).map((item) => (
        <Button
          key={item.path}
          variant={page === item.path ? "secondary" : "ghost"}
          size="sm"
          aria-current={page === item.path ? "page" : undefined}
          onClick={() => onMove(item.path)}
        >
          {item.label}
        </Button>
      ))}
      <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
        {logoutError && <span role="alert" className="text-destructive">{logoutError}</span>}
        {user && <span className="text-muted-foreground">{user.email}</span>}
        {user ? (
          <Button variant="outline" size="sm" onClick={onLogout}>로그아웃</Button>
        ) : (
          <Button variant="outline" size="sm" onClick={() => onMove("/login")}>로그인</Button>
        )}
      </div>
    </nav>
  );
}

// 메인 페이지 레이아웃: _docs/harness/frontend/메인페이지_와이어프레임.png (각 영역 내용은 아직 비어 있음)
function MainPage({ loggedIn, onAccountClick, onHomeClick }: {
  loggedIn: boolean;
  onAccountClick: () => void;
  onHomeClick: () => void;
}) {
  return (
    <div className="grid flex-1 grid-cols-[5fr_1fr] grid-rows-[auto_1fr_auto] gap-4 bg-background p-4 font-sans">
      {/* 2줄 격자: 윗줄 가운데 FindMe!(홈), 아랫줄 로그인/로그아웃 + 검색창 */}
      <header className="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-2 py-8 pl-8">
        <Button
          variant="ghost"
          className="col-start-2 h-auto justify-self-center text-4xl font-extrabold"
          aria-label="FindMe! 홈으로"
          onClick={onHomeClick}
        >
          FindMe!
        </Button>
        <Button variant="ghost" className="h-auto flex-col gap-1 py-2" onClick={onAccountClick}>
          <UserRound className="size-10" aria-hidden="true" />
          {loggedIn ? "로그아웃" : "로그인"}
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
      <main className="rounded-md border">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h4 style={{ margin: 0 }}>Quiz 01. 타이타닉호에 탄 승객은 총 몇 명인가요?</h4>

          <button
            type="button"
            style={{
              background: "transparent",
              border: "1px solid currentColor",
              color: "inherit",
              padding: "4px 8px",
              whiteSpace: "nowrap",
              cursor: "pointer",
            }}
          >
            정답 확인
          </button>
        </div>
      </main>
      <aside className="rounded-md border" />
      <footer className="col-span-2 h-24 rounded-md border" />
    </div>
  );
}

function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [path, setPath] = useState(window.location.pathname);
  const [logoutError, setLogoutError] = useState("");
  useEffect(() => {
    api<User>("/me").then(setUser, () => setUser(null));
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

  function handleLogin(loggedIn: User) {
    // 관리자는 관리자 화면으로, 그 외 사용자는 FindMe AI 화면으로
    const to = loggedIn.is_admin ? "/admin" : "/ai";
    window.history.replaceState(null, "", to);
    setPath(to);
    setUser(loggedIn);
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

  // 로그인이 필요한 화면에 로그아웃 상태로 오면 로그인 화면을, 로그인한 채 로그인 화면에 오면 첫 화면을 보여줌
  let page = path;
  if (!user && (path === "/ai" || path === "/admin")) page = "/login";
  if (user && path === "/login") page = user.is_admin ? "/admin" : "/ai";

  let content;
  if (page === "/login") {
    content = (
      <main className="flex flex-1 items-center justify-center bg-background p-6 font-sans md:p-10">
        <div className="w-full max-w-sm">
          <Button variant="ghost" size="sm" className="mb-4" onClick={() => moveTo("/")}>
            <ArrowLeft aria-hidden="true" />
            메인으로
          </Button>
          <LoginForm onLogin={handleLogin} />
        </div>
      </main>
    );
  } else if (page === "/ai") {
    content = <Chat onLogout={() => setUser(null)} />;
  } else if (page === "/admin") {
    content = user?.is_admin ? (
      <AdminPage email={user.email} />
    ) : (
      <main className="flex flex-1 items-center justify-center bg-background p-6 font-sans">
        <p>관리자만 볼 수 있는 화면입니다.</p>
      </main>
    );
  } else {
    content = (
      <MainPage
        loggedIn={!!user}
        onAccountClick={user ? logout : () => moveTo("/login")}
        onHomeClick={() => moveTo("/")}
      />
    );
  }

  return (
    <div className="flex h-svh flex-col">
      <SiteNav user={user} page={page} logoutError={logoutError} onMove={moveTo} onLogout={logout} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{content}</div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
