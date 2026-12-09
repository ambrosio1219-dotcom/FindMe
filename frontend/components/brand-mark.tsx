import { UserRoundSearch } from "lucide-react";
import { cn } from "cn";

// FindMe 로고: 동그라미 안에 "사람 찾기" 아이콘. 헤더·푸터·로그인·메인 프로필에서 GitHub 로고 자리에 씀
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-background",
        className,
      )}
    >
      <UserRoundSearch className="size-[60%]" />
    </span>
  );
}
