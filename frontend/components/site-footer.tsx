import { BrandMark } from "@/components/brand-mark";
import { SocialLinks } from "@/components/social-links";

// 모든 페이지 맨 아래 (GitHub 푸터처럼): 로고 · 저작권 · 링크 아이콘
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t font-sans">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-3 px-4 py-6 text-xs text-muted-foreground md:px-8">
        <BrandMark className="size-6 bg-muted-foreground" />
        <span>© {new Date().getFullYear()} FindMe</span>
        <SocialLinks className="ml-auto" />
      </div>
    </footer>
  );
}
