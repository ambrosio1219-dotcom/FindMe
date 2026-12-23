"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { FileUp, Grip, LogIn, LogOut, Menu, Moon, Sparkles, Sun } from "lucide-react";
import type { User } from "@/lib/api";
import { BrandMark } from "@/components/brand-mark";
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
  // [수정 12/23] 라운지·작업장은 팀원 5명만 씀 (팀원이 아니면 메뉴에도 안 보임)
  { group: "팀", teamOnly: true, items: [{ path: "/lounge", label: "라운지" }, { path: "/workshop", label: "작업장" }] },
  { group: "데이터", items: [{ path: "/titanic", label: "🚢 타이타닉 데이터" }, { path: "/seoul-cctv", label: "📹 서울 CCTV" }] },
  // [수정 12/21] 페르소나 관리 페이지 추가 (관리자 사무실의 페르소나 관리자 캐릭터로도 들어감)
  // [수정 12/22] 주소록 추가 (메일함의 [주소록] 버튼으로도 들어감).
  {
    group: "관리자",
    adminOnly: true,
    items: [
      { path: "/admin", label: "관리자" },
      { path: "/admin/persona", label: "페르소나 관리" },
      { path: "/admin/address-book", label: "주소록" },
    ],
  },
];

// [추가 12/14] 메뉴 줄 오른쪽 ⋮⋮⋮ 런처(구글 앱 런처 모양) 안의 바로가기 타일. 로그인 타일은 로그인 상태에 따라 아래에서 따로 그림
const LAUNCHER_APPS = [
  { path: "/titanic/features/upload", label: "피처 작업", icon: FileUp, color: "text-green-600 dark:text-green-500" },
  { path: "/saju", label: "사주", icon: Sparkles, color: "text-purple-600 dark:text-purple-400" },
];

// 모든 페이지 맨 위에 똑같이 나오는 메뉴 줄 (GitHub 헤더 배치)
// 왼쪽: ☰ 페이지 메뉴 · 로고(메인으로) / 지금 페이지 이름
// 오른쪽: 다크 모드 · ⋮⋮⋮ 런처(로그인·피처 작업·사주) · 로그인하면 계정 동그라미 → 이메일 · 로그아웃
// [수정 12/14] 예전 </> 개발 도구 목록은 푸터(components/site-footer.tsx)의 개발 도구 칸으로 옮김
// ☰ 메뉴의 관리자 묶음은 관리자에게만, 팀 묶음은 팀원에게만 보임
export function SiteNav({ user, isTeamMember, page, logoutError, onMove, onLogout }: {
  user: User | null;
  isTeamMember: boolean;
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
          {MENU.filter((section) => (!section.adminOnly || user?.is_admin) && (!section.teamOnly || isTeamMember)).map((section, index) => (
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
        <ThemeToggle />
        {/* [추가 12/14] 런처: 로그인(로그인 상태면 로그아웃)·피처 작업·사주 타일. 예전 메뉴 줄의 로그인 버튼과 피처 표의 피처 작업 버튼을 여기로 옮김 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="앱 런처">
              <Grip aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 rounded-2xl p-3">
            <DropdownMenuLabel className="text-center text-xs font-normal text-muted-foreground">FindMe 바로가기</DropdownMenuLabel>
            <div className="grid grid-cols-3 gap-1">
              {user ? (
                <DropdownMenuItem onSelect={onLogout} className="flex-col gap-2 rounded-xl py-3 text-xs">
                  <LogOut className="size-7 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  로그아웃
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => onMove("/login")} className="flex-col gap-2 rounded-xl py-3 text-xs">
                  <LogIn className="size-7 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  로그인
                </DropdownMenuItem>
              )}
              {LAUNCHER_APPS.map((app) => (
                <DropdownMenuItem key={app.path} onSelect={() => onMove(app.path)} className="flex-col gap-2 rounded-xl py-3 text-xs">
                  <app.icon className={`size-7 ${app.color}`} aria-hidden="true" />
                  {app.label}
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        {user && (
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
        )}
      </div>
    </header>
  );
}
