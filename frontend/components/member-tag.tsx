import { Badge } from "@/components/ui/badge";
import type { Place } from "@/lib/presence-store";

// [추가 12/24] 라운지·작업장이 같이 쓰는 접속자 표시: 캐릭터 이름표와 옆 목록이 늘 같은 모양 (초록 점 = 접속 중, 나 · 라운지 · 작업장 배지)
const SMALL = "px-1.5 py-0 text-[10px] leading-4";

export function MemberName({ name, isMe }: { name: string; isMe: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap">
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
      {name}
      {isMe && <Badge className={`${SMALL} border-info-border bg-info text-link`}>나</Badge>}
    </span>
  );
}

export function PlaceBadge({ place }: { place: Place }) {
  return <Badge variant="secondary" className={`${SMALL} border-border`}>{place === "workshop" ? "작업장" : "라운지"}</Badge>;
}
