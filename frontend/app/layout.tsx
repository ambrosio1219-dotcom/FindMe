import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "./app-shell";
import "./globals.css";

export const metadata: Metadata = { title: "FindMe", icons: { icon: "/logo/image.png" } };

// 다크 모드: 저장된 선택(localStorage "theme", 토큰 아님)이 있으면 따르고, 없으면 운영체제 설정을 따름.
// 첫 화면이 그려지기 전에 html에 .dark를 붙여 밝은 화면이 잠깐 보이지 않게 함 (그래서 html에 suppressHydrationWarning)
const THEME_SCRIPT = `
const savedTheme = localStorage.getItem("theme");
document.documentElement.classList.toggle(
  "dark",
  savedTheme ? savedTheme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches,
);`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
