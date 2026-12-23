"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

// [추가 12/23] 라운지 위쪽 안내 (components/lounge.tsx): 도메인 이메일로 처음 들어온 팀원이 Google 계정을 한 번 연결하면,
// 다음부터 로그인 화면의 "Google로 로그인"으로 같은 계정에 들어온다. 이미 연결했으면 아무것도 보이지 않음
// 시작(POST /auth/google/link)과 마무리(/auth/callback)는 백엔드가 하고 라운지로 돌아옴. 실패하면 주소에 google_link 값이 붙음

const FAILED = "Google 계정을 연결하지 못했어요. 다시 시도해 주세요.";
const TAKEN = "이 Google 계정은 이미 따로 가입돼 있어서 연결하지 못했어요. 관리자가 그 계정을 지우면 연결할 수 있어요.";

export function GoogleLink() {
  const returned = useSearchParams().get("google_link");
  const [linked, setLinked] = useState(true); // 확인되기 전에는 숨김
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(returned === "taken" ? TAKEN : returned ? FAILED : "");

  useEffect(() => {
    // 확인하지 못하면 안내만 안 보일 뿐이라 따로 알리지 않음
    api<{ linked: boolean }>("/auth/google/link").then((data) => setLinked(data.linked), () => undefined);
  }, []);

  async function link() {
    setError("");
    setPending(true);
    try {
      const { url } = await api<{ url: string }>("/auth/google/link", {});
      window.location.assign(url); // 구글까지 갔다 와야 해서 전체 페이지 이동
    } catch (error) {
      setError(error instanceof Error ? error.message : FAILED);
    } finally {
      setPending(false);
    }
  }

  if (linked) return null;
  return (
    <section aria-label="Google 계정 연결" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background p-3 text-sm shadow-sm">
      <div className="min-w-0 flex-1 basis-64">
        <p>처음 한 번만 Google 계정을 연결하면, 다음부터는 로그인 화면의 &ldquo;Google로 로그인&rdquo; 버튼으로 바로 들어올 수 있어요.</p>
        {error && <p role="alert" className="mt-1 text-destructive">{error}</p>}
      </div>
      <Button size="sm" disabled={pending} onClick={() => void link()}>
        Google 계정 연결
      </Button>
    </section>
  );
}
