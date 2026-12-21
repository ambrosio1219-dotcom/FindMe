"use client";

import Link from "next/link";
import { Drama } from "lucide-react";

import { PERSONA_PATH } from "@/components/agent-office-sample";
import { Button } from "@/components/ui/button";
import { useUserStore } from "@/lib/user-store";

// [추가 12/21] 손님 페이지(사주 등)에서 관리자에게만 보이는 페르소나 관리 바로가기 (페르소나 관리 페이지의 "페이지 열기"와 짝)
export function PersonaAdminLink() {
  const user = useUserStore((state) => state.user);
  if (!user?.is_admin) return null;
  return (
    <Button asChild variant="outline" size="sm" className="rounded-full">
      <Link href={PERSONA_PATH}>
        <Drama aria-hidden="true" />
        페르소나 관리
      </Link>
    </Button>
  );
}
