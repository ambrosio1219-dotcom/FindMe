import { BookOpen, Megaphone, Search } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// 메인 페이지: 와이어프레임(_docs/harness/frontend/메인페이지_와이어프레임.png)의 칸을 GitHub 프로필 화면처럼 합침
// 왼쪽 프로필(큰 로고 + 이름) · 가운데 검색창과 퀴즈 · 오른쪽 공지사항 (넓은 화면에서 3열, 좁으면 아래로 쌓임)
// 아래 빈 칸은 모든 페이지 공통 푸터(components/site-footer.tsx)로, FindMe! 홈 버튼은 맨 위 메뉴 줄 로고로 옮김
export default function MainPage() {
  return (
    <div className="mx-auto grid w-full max-w-[1280px] flex-1 content-start gap-6 px-4 py-8 font-sans md:grid-cols-[220px_minmax(0,1fr)] md:px-8 xl:grid-cols-[296px_minmax(0,1fr)_296px]">
      {/* 2열일 때 프로필이 두 줄에 걸쳐 있어야 공지사항이 퀴즈 바로 아래로 붙음 */}
      <aside className="flex items-center gap-4 md:row-span-2 md:flex-col md:items-start xl:row-span-1">
        <div className="aspect-square w-16 shrink-0 md:w-full">
          <BrandMark className="size-full border" />
        </div>
        <h1 className="text-2xl font-semibold">FindMe!</h1>
      </aside>

      <main className="flex min-w-0 flex-col gap-4">
        {/* 검색창 (아직 기능 없음) */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input type="search" placeholder="검색" aria-label="검색" className="pl-9" />
        </div>
        {/* 퀴즈: GitHub README 상자처럼 회색 머리줄(제목 · 버튼) + 본문 */}
        <section aria-labelledby="quiz-title" className="rounded-md border">
          <div className="flex items-center gap-2 border-b bg-muted px-4 py-2">
            <BookOpen className="size-4 text-muted-foreground" aria-hidden="true" />
            <h2 id="quiz-title" className="text-sm font-semibold">Quiz 01</h2>
            <Button type="button" variant="outline" size="sm" className="ml-auto">
              정답 확인
            </Button>
          </div>
          <p className="p-6 text-lg">타이타닉호에 탄 승객은 총 몇 명인가요?</p>
        </section>
      </main>

      {/* 공지사항 (관리자 화면에서 쓸 공지가 들어갈 자리, 아직 비어 있음) */}
      <aside aria-labelledby="notice-title" className="h-fit rounded-md border md:col-start-2 xl:col-start-auto">
        <h2 id="notice-title" className="flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold">
          <Megaphone className="size-4 text-muted-foreground" aria-hidden="true" />
          공지사항
        </h2>
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">아직 공지가 없습니다.</p>
      </aside>
    </div>
  );
}
