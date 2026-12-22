"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Drama, ExternalLink, Plus } from "lucide-react";
import { cn } from "cn";

import { ManagerChip } from "@/components/agent-office";
import { PERSONA_MANAGER, ROOMS } from "@/components/agent-office-sample";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

// [추가 12/21] 페르소나 관리 페이지 (app/admin/persona/page.tsx, 관리자 사무실에서 페르소나 관리자 캐릭터를 누르면 옴)
// 사주처럼 손님을 맞는 페이지마다 맡길 페르소나(이름·말투·소개·공개 여부)를 보고, 고치고, 새로 만든다
// [수정 12/21] 샘플 데이터 대신 백엔드 /personas(Supabase personas 표, 관리자만)에 저장한다
// 저장하지 않은 내용이 있을 때 다른 페르소나·새 페르소나를 누르면 확인 창을 띄운다

// 응답·요청 모양: backend/spokes/guest/persona/use_cases/dtos/persona_dto.py와 필드명 같음
type PersonaService = "saju" | "tarot" | "compatibility";
type Persona = {
  id: string;
  name: string;
  service: PersonaService;
  tone: string;
  introduction: string;
  is_public: boolean;
};
type PersonaList = { personas: Persona[] };
type PersonaInput = Omit<Persona, "id">; // 추가·수정 본문

// 페르소나가 맡는 페이지 종류: 화면 이름과 손님 페이지 주소 (페이지가 아직 없으면 null)
const SERVICES: Record<PersonaService, { label: string; path: string | null }> = {
  saju: { label: "사주", path: "/saju" },
  tarot: { label: "타로", path: null },
  compatibility: { label: "궁합", path: null },
};
const SERVICE_KEYS = Object.keys(SERVICES) as PersonaService[];

const NEW = "new"; // 저장 전인 새 페르소나를 고른 상태
const EMPTY: PersonaInput = { name: "", service: "saju", tone: "", introduction: "", is_public: false };

const MANAGER_AGENT = ROOMS.flatMap((room) => room.agents).find((agent) => agent.name === PERSONA_MANAGER);

function inputOf(persona: Persona): PersonaInput {
  return {
    name: persona.name,
    service: persona.service,
    tone: persona.tone,
    introduction: persona.introduction,
    is_public: persona.is_public,
  };
}

function sameInput(a: PersonaInput, b: PersonaInput) {
  return (
    a.name === b.name &&
    a.service === b.service &&
    a.tone === b.tone &&
    a.introduction === b.introduction &&
    a.is_public === b.is_public
  );
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "요청을 처리하지 못했습니다.";
}

export function PersonaManager() {
  const [loadKey, setLoadKey] = useState(0);
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null); // 페르소나 번호 또는 NEW
  const [draft, setDraft] = useState<PersonaInput>(EMPTY); // 입력 칸 값
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null); // 확인 창: 옮겨 가려던 페르소나 번호 또는 NEW

  useEffect(() => {
    let active = true;
    api<PersonaList>("/personas")
      .then((data) => {
        if (!active) return;
        setPersonas(data.personas);
        setLoadError(null);
        // 처음에는 첫 페르소나를 고른다 (하나도 없으면 새 페르소나 입력 칸)
        const first = data.personas[0];
        setSelectedId(first ? first.id : NEW);
        setDraft(first ? inputOf(first) : EMPTY);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(messageOf(error));
      });
    return () => {
      active = false;
    };
  }, [loadKey]);

  const selected = personas?.find((persona) => persona.id === selectedId) ?? null;
  const base = selected ? inputOf(selected) : EMPTY; // 저장된 값 (새 페르소나면 빈 값)
  const dirty = selectedId !== null && !sameInput(draft, base);

  function select(target: string) {
    const persona = personas?.find((item) => item.id === target);
    setSelectedId(target);
    setDraft(persona ? inputOf(persona) : EMPTY);
    setSaveError(null);
    setSaved(false);
    setPendingTarget(null);
  }

  // 저장하지 않은 내용이 있으면 바로 옮기지 않고 확인 창을 띄운다
  function moveTo(target: string) {
    if (target === selectedId) return;
    if (dirty) setPendingTarget(target);
    else select(target);
  }

  function update(change: Partial<PersonaInput>) {
    setDraft((current) => ({ ...current, ...change }));
    setSaved(false);
  }

  async function save() {
    if (selectedId === null) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const result =
        selectedId === NEW
          ? await api<Persona>("/personas", draft)
          : await api<Persona>(`/personas/${selectedId}`, draft);
      setPersonas((current) => {
        const list = current ?? [];
        return list.some((persona) => persona.id === result.id)
          ? list.map((persona) => (persona.id === result.id ? result : persona))
          : [...list, result];
      });
      setSelectedId(result.id);
      setDraft(inputOf(result)); // 백엔드가 앞뒤 공백을 지운 값으로 맞춘다
      setSaved(true);
    } catch (error) {
      setSaveError(messageOf(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex-1 bg-muted/70 p-3 font-sans md:p-4">
      <div className="mx-auto grid w-full max-w-6xl gap-3 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <header className="flex flex-wrap items-center justify-between gap-3 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="icon-sm">
              <Link href="/admin" aria-label="사무실로 돌아가기">
                <ChevronLeft aria-hidden="true" />
              </Link>
            </Button>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold">
                <Drama className="size-6 text-link" aria-hidden="true" />
                페르소나 관리
              </h1>
              <p className="text-sm text-muted-foreground">사주처럼 손님을 맞는 페이지마다 맡길 페르소나를 정해요</p>
            </div>
          </div>
          {MANAGER_AGENT && <ManagerChip agent={MANAGER_AGENT} title="페르소나 관리자" />}
        </header>

        {loadError ? (
          <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border bg-background p-6 text-center lg:col-span-2">
            <p>{loadError}</p>
            <Button
              variant="outline"
              onClick={() => {
                setLoadError(null);
                setLoadKey((key) => key + 1);
              }}
            >
              다시 시도
            </Button>
          </div>
        ) : personas === null ? (
          <p role="status" className="rounded-2xl border bg-background p-6 text-center text-muted-foreground lg:col-span-2">
            페르소나를 불러오는 중…
          </p>
        ) : (
          <>
            <section aria-label="페르소나 목록" className="flex flex-col gap-2 rounded-2xl border bg-background p-3">
              <Button variant="outline" className="rounded-full" disabled={saving} onClick={() => moveTo(NEW)}>
                <Plus aria-hidden="true" />
                새 페르소나
              </Button>
              <ul className="flex flex-col gap-2">
                {personas.map((persona) => (
                  <li key={persona.id}>
                    <button
                      type="button"
                      aria-pressed={persona.id === selectedId}
                      disabled={saving}
                      onClick={() => moveTo(persona.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors hover:bg-muted disabled:opacity-60",
                        persona.id === selectedId && "border-primary bg-muted",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{persona.name}</span>
                        <span className="block text-xs text-muted-foreground">{SERVICES[persona.service].label} 페이지</span>
                      </span>
                      <Badge variant={persona.is_public ? "default" : "outline"} className="shrink-0">
                        {persona.is_public ? "공개" : "비공개"}
                      </Badge>
                    </button>
                  </li>
                ))}
                {selectedId === NEW && (
                  <li className="rounded-xl border border-dashed border-primary bg-muted p-3">
                    <span className="block font-semibold">{draft.name.trim() || "새 페르소나"}</span>
                    <span className="block text-xs text-muted-foreground">저장 전</span>
                  </li>
                )}
              </ul>
            </section>

            {selectedId !== null && (
              <PersonaEditor
                title={selected ? selected.name : "새 페르소나"}
                draft={draft}
                dirty={dirty}
                saving={saving}
                saved={saved}
                error={saveError}
                onChange={update}
                onUndo={() => update(base)}
                onSave={save}
              />
            )}
          </>
        )}
      </div>

      <Dialog open={pendingTarget !== null} onOpenChange={(open) => !open && setPendingTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>저장하지 않은 내용이 있어요</DialogTitle>
            <DialogDescription>고친 내용을 버리고 옮길까요? 남기려면 &apos;계속 고치기&apos;를 누른 뒤 저장하세요.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingTarget(null)}>
              계속 고치기
            </Button>
            <Button variant="destructive" onClick={() => pendingTarget !== null && select(pendingTarget)}>
              버리고 옮기기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PersonaEditor({
  title,
  draft,
  dirty,
  saving,
  saved,
  error,
  onChange,
  onUndo,
  onSave,
}: {
  title: string;
  draft: PersonaInput;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  error: string | null;
  onChange: (change: Partial<PersonaInput>) => void;
  onUndo: () => void;
  onSave: () => void;
}) {
  const page = SERVICES[draft.service].path;
  const nameMissing = !draft.name.trim();

  return (
    <section aria-label={`${title} 페르소나 설정`} className="flex flex-col gap-4 rounded-2xl border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        {page ? (
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link href={page}>
              {SERVICES[draft.service].label} 페이지 열기
              <ExternalLink aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="rounded-full" disabled>
            {SERVICES[draft.service].label} 페이지 준비 중
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="persona-name">이름</Label>
          <Input
            id="persona-name"
            value={draft.name}
            maxLength={30}
            placeholder="예: 해담"
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="persona-service">맡을 페이지</Label>
          <Select value={draft.service} onValueChange={(value) => onChange({ service: value as PersonaService })}>
            <SelectTrigger id="persona-service" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SERVICE_KEYS.map((key) => (
                <SelectItem key={key} value={key}>
                  {SERVICES[key].label}
                  {!SERVICES[key].path && " (페이지 준비 중)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="persona-tone">말투</Label>
        <Input
          id="persona-tone"
          value={draft.tone}
          maxLength={50}
          placeholder="예: 차분하고 따뜻한 존댓말"
          onChange={(event) => onChange({ tone: event.target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="persona-introduction">소개</Label>
        <Textarea
          id="persona-introduction"
          value={draft.introduction}
          maxLength={300}
          rows={4}
          placeholder="손님에게 보여 줄 소개 글"
          onChange={(event) => onChange({ introduction: event.target.value })}
        />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="persona-public"
          checked={draft.is_public}
          onCheckedChange={(checked) => onChange({ is_public: checked === true })}
        />
        <Label htmlFor="persona-public">손님에게 공개</Label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {error && (
          <p role="alert" className="mr-auto text-sm text-destructive">
            {error}
          </p>
        )}
        {!error && saved && (
          <p role="status" className="mr-auto text-sm text-muted-foreground">
            저장했어요.
          </p>
        )}
        {!error && !saved && dirty && nameMissing && <p className="mr-auto text-sm text-destructive">이름을 입력해 주세요.</p>}
        <Button variant="outline" disabled={!dirty || saving} onClick={onUndo}>
          되돌리기
        </Button>
        <Button disabled={!dirty || nameMissing || saving} onClick={onSave}>
          {saving ? "저장 중…" : "저장"}
        </Button>
      </div>
    </section>
  );
}
