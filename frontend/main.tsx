import { Fragment, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, CodeXml, Menu, Moon, Search, Sun } from "lucide-react";
import { api, type User } from "./api";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import titanicHero from "./assets/titanic-hero.jpg";
import { AdminPage } from "./Admin";
import { Chat } from "./Chat";
import { TitanicDashboard } from "./Titanic";
import "./index.css";
import "./style.css";

// 다크 모드: 저장된 선택(localStorage "theme", 토큰 아님)이 있으면 따르고, 없으면 운영체제 설정을 따름.
// 첫 화면이 그려지기 전에 html에 .dark를 붙여 밝은 화면이 잠깐 보이지 않게 함
const savedTheme = localStorage.getItem("theme");
document.documentElement.classList.toggle(
  "dark",
  savedTheme ? savedTheme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches,
);

// 맨 위 메뉴 줄 오른쪽 끝의 다크 모드 버튼 (누를 때마다 바꾸고 선택을 저장)
function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  }
  const label = dark ? "라이트 모드로 전환" : "다크 모드로 전환";
  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={toggle}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}

// GitHub 로고 SVG 경로 (Simple Icons, CC0). 맨 아래 링크 버튼과 개발 도구 메뉴에서 같이 씀
const GITHUB_ICON = "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

const MENU = [
  { group: "페이지", items: [{ path: "/", label: "메인" }, { path: "/ai", label: "FindMe AI" }] },
  { group: "데이터", items: [{ path: "/titanic", label: "🚢 타이타닉 데이터" }] },
  { group: "관리자", adminOnly: true, items: [{ path: "/admin", label: "관리자" }] },
];

// ☰ 옆 </> 버튼의 개발 도구 목록 (각 서비스 공식 홈페이지). icon은 Simple Icons(CC0) 로고 SVG 경로, color는 브랜드 색
// 검정 로고(GitHub·Vercel·AWS)는 다크 모드에서도 보이게 글자색(currentColor)을 따름
// AWS 로고는 Simple Icons에 없어서 icon을 비워 두고 글자 "aws"로 표시
const DEV_TOOLS = [
  { label: "GitHub", href: "https://github.com/", color: "currentColor", icon: GITHUB_ICON },
  {
    label: "Cloudflare",
    href: "https://www.cloudflare.com/",
    color: "#F38020",
    icon: "M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727",
  },
  { label: "Vercel", href: "https://vercel.com/", color: "currentColor", icon: "m12 1.608 12 20.784H0Z" },
  {
    label: "Docker",
    href: "https://www.docker.com/",
    color: "#6172FF",
    icon: "M20.5 5A2.5 2.5 0 0 0 18 7.5 2.5 2.5 0 0 0 15.5 5H12v2a3 3 0 0 0 3 3h1.5v1.5H15A4.5 4.5 0 0 1 10.5 7V5H4a4 4 0 0 0-4 4v6a4 4 0 0 0 4 4h11a4 4 0 0 0 4-4v-5h2a3 3 0 0 0 3-3V5Z",
  },
  { label: "AWS", href: "https://aws.amazon.com/", color: "currentColor", icon: "" },
];

// 모든 페이지 맨 위에 똑같이 나오는 메뉴. ☰를 누르면 묶음별 메뉴가 열림 (관리자 묶음은 관리자에게만 보임)
function SiteNav({ user, page, logoutError, onMove, onLogout }: {
  user: User | null;
  page: string;
  logoutError: string;
  onMove: (to: string) => void;
  onLogout: () => void;
}) {
  return (
    <nav aria-label="사이트 메뉴" className="flex flex-wrap items-center gap-1 border-b bg-background px-4 py-2 font-sans">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="메뉴 열기">
            <Menu aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          {MENU.filter((section) => !section.adminOnly || user?.is_admin).map((section, index) => (
            <Fragment key={section.group}>
              {index > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel>{section.group}</DropdownMenuLabel>
              {/* 지금 있는 페이지에 점 표시 */}
              <DropdownMenuRadioGroup value={page} onValueChange={onMove}>
                {section.items.map((item) => (
                  <DropdownMenuRadioItem key={item.path} value={item.path}>
                    {item.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="개발 도구">
            <CodeXml aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuLabel className="text-xs text-muted-foreground">개발 도구</DropdownMenuLabel>
          {DEV_TOOLS.map((tool) => (
            <DropdownMenuItem key={tool.label} asChild className="gap-3 py-2">
              <a href={tool.href} target="_blank" rel="noreferrer">
                {tool.icon ? (
                  <svg viewBox="0 0 24 24" fill={tool.color} className="size-5 text-foreground" aria-hidden="true">
                    <path d={tool.icon} />
                  </svg>
                ) : (
                  <span className="w-5 text-center text-xs font-bold" style={{ color: tool.color }} aria-hidden="true">
                    aws
                  </span>
                )}
                {tool.label}
              </a>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
        {logoutError && <span role="alert" className="text-destructive">{logoutError}</span>}
        {user && <span className="text-muted-foreground">{user.email}</span>}
        {user ? (
          <Button variant="outline" size="sm" onClick={onLogout}>로그아웃</Button>
        ) : (
          <Button variant="outline" size="sm" onClick={() => onMove("/login")}>로그인</Button>
        )}
        <ThemeToggle />
      </div>
    </nav>
  );
}

// 맨 아래 칸 밑 링크 버튼. icon은 Simple Icons(simpleicons.org, CC0)의 로고 SVG 경로
const LINKS = [
  {
    label: "GitHub",
    href: "https://github.com/ambrosio1219-dotcom",
    icon: GITHUB_ICON,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/channel/UCqVnXB3e4yP6Oe7HA5MK4MQ",
    icon: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/port_foliojs/",
    icon: "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
  },
  {
    label: "Gmail",
    href: "mailto:ambrosio1219@gmail.com",
    icon: "M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z",
  },
];

// 메인 페이지 레이아웃: _docs/harness/frontend/메인페이지_와이어프레임.png (각 영역 내용은 아직 비어 있음)
// 링크 아이콘 줄: 가운데 정렬, 12px 간격 (메인·타이타닉 페이지 맨 아래)
function SocialLinks({ className = "" }: { className?: string }) {
  return (
    <div className={`flex justify-center gap-3 ${className}`}>
      {LINKS.map((link) => (
        <Button key={link.label} asChild variant="outline" size="icon-lg" className="rounded-full">
          <a href={link.href} target="_blank" rel="noreferrer" aria-label={link.label} title={link.label}>
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden="true">
              <path d={link.icon} />
            </svg>
          </a>
        </Button>
      ))}
    </div>
  );
}

function MainPage({ onHomeClick }: { onHomeClick: () => void }) {
  return (
    <div className="grid flex-1 grid-cols-[5fr_1fr] grid-rows-[auto_1fr_auto_auto] gap-4 bg-background p-4 font-sans">
      {/* 2줄: 윗줄 가운데 FindMe!(홈), 아랫줄 검색창 */}
      <header className="grid items-center gap-y-2 py-8">
        <Button
          variant="ghost"
          className="h-auto justify-self-center text-4xl font-extrabold"
          aria-label="FindMe! 홈으로"
          onClick={onHomeClick}
        >
          FindMe!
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
      <footer className="col-span-2 h-24 w-2/3 justify-self-center rounded-md border" />
      <SocialLinks className="col-span-2" />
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
  } else if (page === "/titanic") {
    // 위쪽 가운데 히어로 사진(최대 너비 1024px, 화면 높이의 40%. 배가 덜 잘리게 세로 52% 지점 기준으로 자름)
    // + 생존자 예측 대시보드(Titanic.tsx, 지금은 더미값) + 맨 아래 링크 아이콘
    // 사진: F. G. O. Stuart, 1912년 4월 10일 사우샘프턴 출항, 퍼블릭 도메인 (commons.wikimedia.org/wiki/File:RMS_Titanic_3.jpg)
    content = (
      <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
        <img
          src={titanicHero}
          alt="바다 위를 항해하는 타이타닉호 흑백 사진"
          className="mx-auto h-[40svh] w-full max-w-5xl rounded-md object-cover object-[center_52%]"
        />
        <TitanicDashboard />
        <SocialLinks />
      </div>
    );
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
      <MainPage onHomeClick={() => moveTo("/")} />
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
