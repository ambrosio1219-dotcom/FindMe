"use client";

import { useEffect, useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { api } from "@/lib/api";

// [추가 12/21] 사주 페이지(app/saju/page.tsx)에 보여 줄 공개 페르소나 (관리자가 페르소나 관리에서 "손님에게 공개"로 둔 사주 페르소나)
// 백엔드 GET /personas/public?service=saju (로그인 불필요). 불러오는 중·실패·0개면 아무것도 보이지 않는다 (사주 입력은 그대로 쓸 수 있게)

// 응답 모양: backend/spokes/guest/persona/use_cases/dtos/persona_dto.py의 PublicPersona와 필드명 같음
type PublicPersona = { id: string; name: string; tone: string; introduction: string };
type PublicPersonaList = { personas: PublicPersona[] };

export function SajuPersonas() {
  const [personas, setPersonas] = useState<PublicPersona[]>([]);

  useEffect(() => {
    let active = true;
    api<PublicPersonaList>("/personas/public?service=saju")
      .then((data) => {
        if (active) setPersonas(data.personas);
      })
      .catch(() => {
        // 페르소나 소개는 덧붙이는 정보라, 못 불러오면 칸을 숨기기만 한다
      });
    return () => {
      active = false;
    };
  }, []);

  if (personas.length === 0) return null;

  return (
    <section aria-labelledby="saju-personas-title" className="mx-auto flex w-full max-w-xl flex-col gap-2">
      <h2 id="saju-personas-title" className="text-sm font-medium text-muted-foreground">
        사주를 봐 드릴 페르소나
      </h2>
      <ul className="flex flex-col gap-2">
        {personas.map((persona) => (
          <li key={persona.id} className="flex items-start gap-3 rounded-xl border bg-card p-3 text-card-foreground">
            <Avatar>
              <AvatarFallback className="bg-purple-100 font-semibold text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                {persona.name.slice(0, 1)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 break-keep">
              <p className="font-semibold">{persona.name}</p>
              {persona.tone && <p className="text-xs text-muted-foreground">{persona.tone}</p>}
              {persona.introduction && <p className="mt-1 text-sm">{persona.introduction}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
