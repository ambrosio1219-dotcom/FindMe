"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { CodeXml, LogOut, Menu, Moon, Sun } from "lucide-react";
import type { User } from "@/lib/api";
import { BrandMark } from "@/components/brand-mark";
import { GITHUB_ICON } from "@/components/social-links";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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

// 맨 위 메뉴 줄 오른쪽의 다크 모드 버튼 (누를 때마다 바꾸고 선택을 저장)
// 첫 화면의 다크 모드는 app/layout.tsx의 스크립트가 정함. 이 버튼은 로그인 확인이 끝난 뒤 브라우저에서만 그려짐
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
    <Button variant="outline" size="icon-sm" aria-label={label} title={label} onClick={toggle}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}

const MENU = [
  { group: "페이지", items: [{ path: "/", label: "메인" }, { path: "/ai", label: "FindMe AI" }] },
  { group: "데이터", items: [{ path: "/titanic", label: "🚢 타이타닉 데이터" }] },
  { group: "관리자", adminOnly: true, items: [{ path: "/admin", label: "관리자" }] },
];

// 메뉴 줄 오른쪽 </> 버튼의 개발 도구 목록 (각 서비스 공식 홈페이지). icon은 Simple Icons(CC0) 로고 SVG 경로, color는 브랜드 색
// 검정 로고(GitHub·Vercel·Next.js·AWS)는 다크 모드에서도 보이게 글자색(currentColor)을 따름
// AWS 로고는 Simple Icons에 없어서 icon을 비워 두고 글자 "aws"로 표시
const DEV_TOOLS = [
  { label: "GitHub", href: "https://github.com/ambrosio1219-dotcom", color: "currentColor", icon: GITHUB_ICON },
  {
    label: "Cloudflare",
    href: "https://www.cloudflare.com/",
    color: "#F38020",
    icon: "M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727",
  },
  { label: "Vercel", href: "https://vercel.com/abcd-bbe8", color: "currentColor", icon: "m12 1.608 12 20.784H0Z" },
  {
    label: "Next.js",
    href: "https://nextjs.org/",
    color: "currentColor",
    icon: "M18.665 21.978C16.758 23.255 14.465 24 12 24 5.377 24 0 18.623 0 12S5.377 0 12 0s12 5.377 12 12c0 3.583-1.574 6.801-4.067 9.001L9.219 7.2H7.2v9.596h1.615V9.251l9.85 12.727Zm-3.332-8.533 1.6 2.061V7.2h-1.6v6.245Z",
  },
  {
    label: "Docker",
    href: "https://www.docker.com/",
    color: "#6172FF",
    icon: "M20.5 5A2.5 2.5 0 0 0 18 7.5 2.5 2.5 0 0 0 15.5 5H12v2a3 3 0 0 0 3 3h1.5v1.5H15A4.5 4.5 0 0 1 10.5 7V5H4a4 4 0 0 0-4 4v6a4 4 0 0 0 4 4h11a4 4 0 0 0 4-4v-5h2a3 3 0 0 0 3-3V5Z",
  },
  { label: "AWS", href: "https://aws.amazon.com/", color: "currentColor", icon: "" },
];

// 모든 페이지 맨 위에 똑같이 나오는 메뉴 줄 (GitHub 헤더 배치)
// 왼쪽: ☰ 페이지 메뉴 · 로고(메인으로) / 지금 페이지 이름
// 오른쪽: </> 개발 도구 · 다크 모드 · 로그인 버튼 (로그인하면 계정 동그라미 → 이메일 · 로그아웃)
// ☰ 메뉴의 관리자 묶음은 관리자에게만 보임
export function SiteNav({ user, page, logoutError, onMove, onLogout }: {
  user: User | null;
  page: string;
  logoutError: string;
  onMove: (to: string) => void;
  onLogout: () => void;
}) {
  const current = MENU.flatMap((section) => section.items).find((item) => item.path === page);
  return (
    <header className="flex flex-wrap items-center gap-3 border-b bg-muted px-4 py-3 font-sans md:px-8">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon-sm" aria-label="메뉴 열기">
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
      <nav aria-label="현재 위치" className="flex min-w-0 items-center gap-2 text-sm">
        <Link href="/" className="flex items-center gap-2 font-semibold hover:underline">
          <BrandMark />
          FindMe
        </Link>
        {current && (
          <>
            <span className="text-muted-foreground" aria-hidden="true">/</span>
            <span aria-current="page" className="truncate font-semibold">{current.label}</span>
          </>
        )}
      </nav>
      <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
        {logoutError && <span role="alert" className="text-destructive">{logoutError}</span>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon-sm" aria-label="개발 도구">
              <CodeXml aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="text-xs text-muted-foreground">개발 도구</DropdownMenuLabel>
            {DEV_TOOLS.map((tool) => (
              <DropdownMenuItem key={tool.label} asChild className="gap-3 py-2">
                <a href={tool.href} target="_blank" rel="noreferrer">
                  {tool.icon ? (
                    <svg viewBox="0 0 24 24" fill={tool.color} className="size-5 text-foreground" aria-hidden="true">
                      <path d={tool.icon} />
                    </svg>
                  ) : (
                    <span className="w-5 text-center text-xs font-bold" aria-hidden="true">
                      aws
                    </span>
                  )}
                  {tool.label}
                </a>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <ThemeToggle />
        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="계정 메뉴">
                <Avatar>
                  <AvatarFallback className="border bg-background font-semibold text-foreground">
                    {user.email.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <span className="block text-xs text-muted-foreground">로그인 계정</span>
                <span className="block truncate font-semibold">{user.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onLogout}>
                <LogOut aria-hidden="true" />
                로그아웃
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button variant="outline" size="sm" onClick={() => onMove("/login")}>로그인</Button>
        )}
      </div>
    </header>
  );
}
