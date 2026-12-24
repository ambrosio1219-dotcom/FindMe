"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlarmClock,
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  CircleCheck,
  Coffee,
  Drama,
  Gamepad2,
  Hourglass,
  Keyboard,
  Mail,
  MoreVertical,
  Network,
  Palette,
  Paperclip,
  Plus,
  Send,
  SlidersHorizontal,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { BrandMark } from "@/components/brand-mark";
import type { SceneMode } from "@/components/office-3d";
import { MailInbox } from "@/components/mail-inbox";
import { TeamPresenceCard } from "@/components/team-presence-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  GAMER,
  MAIL_MANAGER,
  ORCHESTRATOR,
  PERSONA_MANAGER,
  PERSONA_PATH,
  ROOMS,
  SCHEDULE,
  type Agent,
  type AgentStatus,
  type Approval,
  type Room,
  type Step,
  type StepState,
} from "@/components/agent-office-sample";

// [추가 12/18] 관리자 첫 화면 = 멀티 에이전트 사무실 (app/admin/page.tsx). 사용자가 보낸 샘플 그림 배치를 따름
// 왼쪽 아이콘 줄 · 채팅방 목록 / 가운데 사무실 장면 / 오른쪽 상세·결과물·대화 탭
// 데이터는 가짜 샘플(components/agent-office-sample.ts). 방 선택과 오른쪽 탭만 동작하고, 승인·입력·팀 관리는 준비 중(비활성)
// [수정 12/21] 사무실 장면은 3D(components/office-3d.tsx): 캐릭터가 상태별로 움직이고, 이름표는 캐릭터 머리 위에 붙음
// [추가 12/21] 페르소나 관리자(Miro) 캐릭터나 이름표를 누르면 페르소나 관리 페이지(/admin/persona)로 감
// [추가 12/18] 메일함: 왼쪽 아이콘 줄(큰 화면)이나 채팅방 목록의 메일함 카드를 누르면 사무실 자리에 메일함(components/mail-inbox.tsx)이 나옴
// [추가 12/21] 가운데 3D는 5개 팀 사무실을 한 장면에 십자로 놓음. 처음엔 전체 라운지(all)로 5팀을 다 보여 주고,
//   팀(목록 카드·3D 방·팀 배지)을 누르면 그 팀으로 확대(focus), 라운지 카드나 아래 "라운지" 버튼으로 전체 보기로 돌아옴
// [추가 12/24] 전체 라운지 앞쪽 지휘석에 오케스트레이터(헤드헌터)가 있음. 라운지에서 건네는 말은 헤드헌터가 받는 자리 (입력창 @이름, 아직 준비 중)

// [추가 12/23] report = 게이머(Kai)를 눌러 연 메일함. 가장 최근 "[개발 보고]" 메일이 바로 열린다
type View = "office" | "mail" | "report";

// [수정 12/22] 상태마다 글자·아이콘·색을 한 벌로 (3D 이름표와 오른쪽 상세 카드가 StatusBadge로 같이 씀)
const STATUS: Record<AgentStatus, { label: string; icon: LucideIcon; className: string }> = {
  ready: {
    label: "준비됨",
    icon: CircleCheck,
    className: "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  },
  working: {
    label: "작업 중",
    icon: Keyboard,
    className: "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300",
  },
  waiting: {
    label: "승인 대기",
    icon: Hourglass,
    className: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
  },
};
const STEP_LABEL: Record<StepState, string> = { done: "끝남", handoff: "넘겨받음", active: "진행 중", pending: "곧 진행" };

// 에이전트 이름별 색 (여러 방에 나와도 같은 색)
const AGENT_COLORS: Record<string, string> = {
  Ara: "border-orange-300 bg-orange-50 text-orange-700",
  Miro: "border-sky-300 bg-sky-50 text-sky-700",
  Remi: "border-pink-300 bg-pink-50 text-pink-700",
  Juno: "border-violet-300 bg-violet-50 text-violet-700",
  Theo: "border-emerald-300 bg-emerald-50 text-emerald-700",
  Kai: "border-blue-300 bg-blue-50 text-blue-700",
  Nova: "border-teal-300 bg-teal-50 text-teal-700",
  Lumi: "border-rose-300 bg-rose-50 text-rose-700",
};
// [추가 12/22] 왼쪽 방 선택과 오른쪽 상세가 같이 쓰는 모양: 테두리 있는 판(PANEL) 위에 옅은 회색 카드(CARD), 고른 카드는 파란 테두리(SELECTED)
// 간격은 묶음 사이 gap-4, 묶음 안 카드 사이 gap-2로 맞춤. 메일함(mail-inbox.tsx)의 판도 같은 모양
const PANEL = "rounded-2xl border bg-background p-3 shadow-sm";
const CARD = "rounded-xl border bg-muted/60 p-3";
const CARD_BUTTON = cn(CARD, "flex w-full items-center gap-3 text-left transition-colors hover:bg-accent");
const SELECTED = "border-link bg-info/50 ring-2 ring-link/20 hover:bg-info";
const SECTION_TITLE = "text-xs font-semibold text-muted-foreground";
const ROOM_ICON_COLORS = ["text-orange-500", "text-sky-500", "text-emerald-600", "text-violet-500", "text-amber-500"];

// [추가 12/21] 3D 장면은 three.js가 브라우저(WebGL)에서만 돌아서 서버 렌더링 없이 불러옴 (관리자 사무실을 열 때만 내려받음)
const Office3D = dynamic(() => import("@/components/office-3d").then((module) => module.Office3D), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">사무실을 불러오는 중…</p>
  ),
});

const AGENT_TOTAL = new Set([ORCHESTRATOR, ...ROOMS.flatMap((room) => room.agents)].map((agent) => agent.name)).size;
const MAIL_MANAGER_AGENT = ROOMS.flatMap((room) => room.agents).find((agent) => agent.name === MAIL_MANAGER);

function colorOf(name: string) {
  return AGENT_COLORS[name] ?? "border-border bg-muted text-foreground";
}

function countText(room: Room) {
  return `에이전트 ${room.agents.length}명 · 결과물 ${room.outputs.length}개`;
}

export function AgentOffice() {
  const [roomId, setRoomId] = useState(ROOMS[0].id);
  // [수정 12/22] 주소록에서 돌아올 때(/admin?view=mail)는 메일함부터 보여 줌
  const startWithMail = useSearchParams().get("view") === "mail";
  const [view, setView] = useState<View>(startWithMail ? "mail" : "office");
  const [sceneMode, setSceneMode] = useState<SceneMode>("all"); // [추가 12/21] 첫 화면은 5팀 전체 라운지
  const room = ROOMS.find((item) => item.id === roomId) ?? ROOMS[0];
  const focusRoom = (id: string) => {
    setRoomId(id);
    setSceneMode("focus");
  };
  const showAll = () => setSceneMode("all");

  return (
    <div className="flex-1 bg-muted/70 p-3 font-sans md:p-4">
      <div className="mx-auto grid w-full max-w-[1600px] gap-3 lg:grid-cols-[16rem_minmax(0,1fr)] xl:h-[calc(100svh-6rem)] xl:min-h-[680px] xl:grid-cols-[3.5rem_16rem_minmax(0,1fr)_19rem]">
        <IconRail view={view === "office" ? "office" : "mail"} onChange={setView} />
        {view !== "office" ? (
          <MailInbox
            key={view}
            openReport={view === "report"}
            manager={MAIL_MANAGER_AGENT && <ManagerChip agent={MAIL_MANAGER_AGENT} title="메일 관리자" />}
            onBack={() => setView("office")}
            className="lg:col-span-2 xl:col-span-3"
          />
        ) : (
          <>
            <RoomList
              selectedId={room.id}
              sceneMode={sceneMode}
              onSelect={focusRoom}
              onShowAll={showAll}
              onOpenMail={() => setView("mail")}
            />
            <OfficeScene
              room={room}
              mode={sceneMode}
              onSelectRoom={focusRoom}
              onShowAll={showAll}
              onOpenMail={() => setView("mail")}
              onOpenReport={() => setView("report")}
            />
            <RoomPanel room={room} />
          </>
        )}
      </div>
    </div>
  );
}

// 맨 왼쪽 아이콘 줄 (큰 화면에서만). 사무실·메일함을 오가고, 나머지는 준비 중
function IconRail({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const items = [
    { value: "office" as const, label: "멀티 에이전트 사무실", icon: Building2 },
    { value: "mail" as const, label: `메일함 (메일 관리자 ${MAIL_MANAGER})`, icon: Mail },
  ];

  return (
    <nav aria-label="관리자 메뉴" className={cn(PANEL, "hidden flex-col items-center gap-6 px-0 py-4 xl:flex")}>
      <BrandMark className="size-9" />
      <div className="flex flex-col items-center gap-2">
        {items.map((item) => (
          <Button
            key={item.value}
            variant="ghost"
            size="icon"
            title={item.label}
            aria-label={item.label}
            aria-current={view === item.value ? "page" : undefined}
            onClick={() => onChange(item.value)}
            className={cn("size-10 rounded-xl", view === item.value && "bg-foreground text-background hover:bg-foreground/90 hover:text-background")}
          >
            <item.icon className="size-5" aria-hidden="true" />
          </Button>
        ))}
        <Button variant="ghost" size="icon" disabled aria-label="꾸미기 (준비 중)">
          <Palette aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon" disabled aria-label="설정 (준비 중)">
          <SlidersHorizontal aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

function RoomList({
  selectedId,
  sceneMode,
  onSelect,
  onShowAll,
  onOpenMail,
}: {
  selectedId: string;
  sceneMode: SceneMode;
  onSelect: (id: string) => void;
  onShowAll: () => void;
  onOpenMail: () => void;
}) {
  const position = ROOMS.findIndex((room) => room.id === selectedId) + 1;

  return (
    <aside aria-label="채팅방" className={cn(PANEL, "flex min-h-0 flex-col gap-4 overflow-y-auto")}>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" disabled aria-label="뒤로 (준비 중)">
          <ChevronLeft aria-hidden="true" />
        </Button>
        <h1 className="text-base font-semibold md:text-lg">채팅방</h1>
        {/* [추가 12/21] 휴대폰에서는 아래 메일함 카드를 숨기는 대신 여기 작은 아이콘으로 접어 둔다 (작은 화면에는 메일함 입구가 이것뿐) */}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onOpenMail}
          aria-label={`메일함 열기 (메일 관리자 ${MAIL_MANAGER})`}
          className="ml-auto md:hidden"
        >
          <Mail className="text-link" aria-hidden="true" />
        </Button>
      </div>

      {/* [추가 12/23] 라운지·작업장에 들어와 있는 팀원 (휴대폰에서도 보임) */}
      <TeamPresenceCard className={CARD} />

      {/* [수정 12/21] 휴대폰에서는 라운지·일정방·메일함 카드를 숨겨 팀 5개가 첫 화면에 다 보이게 한다 (docs/agent-office-mobile-layout.md) */}
      <div className="hidden flex-col gap-2 md:flex">
        {/* [수정 12/21] 라운지 카드를 누르면 가운데 3D가 5팀 전체 보기로 바뀜 (전체 보기 중이면 파란 테두리) */}
        <button
          type="button"
          onClick={onShowAll}
          aria-pressed={sceneMode === "all"}
          className={cn(CARD_BUTTON, sceneMode === "all" && SELECTED)}
        >
          <Coffee className="size-6 shrink-0 text-amber-700" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">라운지</span>
            <span className="block text-xs text-muted-foreground">
              활동 중인 팀 {ROOMS.length}개 · 근무 중 에이전트 {AGENT_TOTAL}명
            </span>
          </span>
        </button>
        <InfoCard icon={<AlarmClock className="size-6 text-red-500" aria-hidden="true" />} title="일정방">
          {SCHEDULE.running}개 진행 중 · 전체 {SCHEDULE.total}개
        </InfoCard>
        {/* 메일함 입구 (작은 화면에는 왼쪽 아이콘 줄이 없어서 여기에도 둠) */}
        <button
          type="button"
          onClick={onOpenMail}
          className={CARD_BUTTON}
        >
          <Mail className="size-6 shrink-0 text-link" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">메일함</span>
            <span className="block text-xs text-muted-foreground">메일 관리자 {MAIL_MANAGER} 에이전트 · 읽기와 쓰기</span>
          </span>
        </button>
      </div>

      <section className="flex flex-col gap-2">
        <div className={cn(SECTION_TITLE, "flex items-center justify-between")}>
          <h2>방 목록</h2>
          <span>
            {position} / {ROOMS.length}
          </span>
        </div>
        <Button variant="outline" size="sm" className="hidden rounded-full md:inline-flex" disabled>
          <Plus aria-hidden="true" />새 채팅방 (준비 중)
        </Button>

        <ul className="flex flex-col gap-2">
          {ROOMS.map((room, index) => {
            const selected = room.id === selectedId;
            return (
              <li key={room.id}>
                <button
                  type="button"
                  onClick={() => onSelect(room.id)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(CARD_BUTTON, "relative", selected && SELECTED)}
                >
                  {/* 승인을 기다리는 방: 선택하지 않았을 때 왼쪽 위 빨간 점 */}
                  {room.approval && !selected && (
                    <>
                      <span aria-hidden="true" className="absolute top-2 left-2 size-2 rounded-full bg-destructive" />
                      <span className="sr-only">확인 필요</span>
                    </>
                  )}
                  <room.icon className={cn("size-6 shrink-0", ROOM_ICON_COLORS[index])} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{room.name}</span>
                    <span className="block text-xs text-muted-foreground">{countText(room)}</span>
                  </span>
                  <MoreVertical className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </aside>
  );
}

function InfoCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className={cn(CARD, "flex items-center gap-3")}>
      {icon}
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

function OfficeScene({
  room,
  mode,
  onSelectRoom,
  onShowAll,
  onOpenMail,
  onOpenReport,
}: {
  room: Room;
  mode: SceneMode;
  onSelectRoom: (id: string) => void;
  onShowAll: () => void;
  onOpenMail: () => void;
  onOpenReport: () => void;
}) {
  const router = useRouter();
  const leader = room.agents[0];
  const all = mode === "all";
  const listener = all ? ORCHESTRATOR : leader; // 입력창의 말을 받을 에이전트: 라운지에서는 오케스트레이터, 한 팀에서는 그 팀 담당
  // 누를 수 있는 캐릭터: 페르소나 관리자는 페르소나 관리 페이지로, 메일 관리자는 메일함으로 ([추가 12/22]), 게이머는 최근 개발 보고로 ([추가 12/23])
  const clickActionOf = (agent: Agent) => {
    if (agent.name === PERSONA_MANAGER) return () => router.push(PERSONA_PATH);
    if (agent.name === GAMER) return onOpenReport;
    return agent.name === MAIL_MANAGER ? onOpenMail : undefined;
  };

  return (
    <section aria-label={all ? "전체 사무실" : `${room.name} 사무실`} className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl p-2 md:p-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{all ? "전체 사무실 (라운지)" : room.name}</h2>
          <p className="text-sm text-muted-foreground">
            {all ? `활동 중인 팀 ${ROOMS.length}개 · 근무 중 에이전트 ${AGENT_TOTAL}명` : countText(room)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
            실시간
          </span>
          <Badge variant="outline" className="bg-background text-muted-foreground">
            샘플 화면 · 에이전트 연결 준비 중
          </Badge>
        </div>
      </header>

      {/* 사무실 장면: 좁은 화면에서는 가로로 밀어서 봄 */}
      <div className="min-h-0 flex-1 overflow-x-auto">
        <div className="relative isolate h-full min-h-[440px] min-w-[600px]">
          <Office3D
            rooms={ROOMS}
            orchestrator={ORCHESTRATOR}
            selectedRoomId={room.id}
            mode={mode}
            onSelectRoom={onSelectRoom}
            renderAgentLabel={(agent, index) => (
              <AgentLabel agent={agent} number={index + 1} selected={agent === leader} onClick={clickActionOf(agent)} />
            )}
            renderRoomBadge={(item, index) => (
              <RoomBadge room={item} index={index} selected={item.id === room.id} onSelect={() => onSelectRoom(item.id)} />
            )}
            renderOrchestratorLabel={() => <OrchestratorLabel />}
            clickActionOf={clickActionOf}
          />
          {/* 승인 요청 카드는 한 팀을 볼 때만 (전체 보기에서는 방들을 가리지 않게 숨기고, 팀 배지의 빨간 점으로 알림) */}
          {/* [수정 12/22] 캐릭터가 방 뒤쪽 화이트보드까지 걸어가므로, 이름표를 가리지 않게 캐릭터가 지나가지 않는 왼쪽 아래 구석에 둠 */}
          {!all && room.approval && (
            <div className="absolute bottom-0 left-0 z-20 w-72 rounded-2xl border-2 border-foreground bg-background p-3 shadow-lg">
              <ApprovalHeader approval={room.approval} />
              <p className="mt-2 text-sm">{room.approval.message}</p>
              <ApprovalActions />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        {/* [수정 12/21] 한 팀을 볼 때 누르면 5팀 전체 보기로 돌아감 (전체 보기 중에는 비활성) */}
        <Button variant="outline" size="sm" className="rounded-full bg-background" disabled={all} onClick={onShowAll}>
          <ArrowLeft aria-hidden="true" />
          라운지
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="rounded-full bg-background" disabled>
            팀 관리
          </Button>
          <Button variant="outline" size="icon-sm" className="rounded-full bg-background" disabled aria-label="일정 (준비 중)">
            <CalendarDays aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-xl items-center gap-2 rounded-full border bg-background py-1.5 pr-2 pl-3 shadow-sm">
        <Badge className="shrink-0 rounded-full bg-foreground text-background">@{listener.name}</Badge>
        <Input
          disabled
          aria-label={`${listener.name}에게 보낼 메시지`}
          placeholder="무엇이든 말해 보세요 — 에이전트가 실제로 답합니다 (준비 중)"
          className="h-8 border-0 bg-transparent shadow-none focus-visible:ring-0 disabled:opacity-100"
        />
        <Button variant="ghost" size="icon-sm" disabled aria-label="파일 첨부 (준비 중)">
          <Paperclip aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-sm" disabled aria-label="보내기 (준비 중)">
          <Send aria-hidden="true" />
        </Button>
      </div>
    </section>
  );
}

// [추가 12/21] 전체 보기에서 각 3D 방 위에 붙는 팀 배지: 누르면 그 팀으로 확대. 승인 대기 팀은 빨간 점 + "확인 필요"
function RoomBadge({ room, index, selected, onSelect }: { room: Room; index: number; selected: boolean; onSelect: () => void }) {
  const Icon = room.icon;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`${room.name} 보기${room.approval ? " (확인 필요)" : ""}`}
      className={cn(
        "pointer-events-auto relative flex items-center gap-1.5 rounded-full border bg-background/95 px-2.5 py-1 text-xs font-semibold whitespace-nowrap shadow-sm transition-colors hover:bg-muted",
        selected && "border-link ring-2 ring-link/20",
      )}
    >
      {room.approval && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-destructive" />}
      <Icon className={cn("size-3.5", ROOM_ICON_COLORS[index])} aria-hidden="true" />
      {room.name}
    </button>
  );
}

// [추가 12/24] 전체 보기에서 지휘석의 오케스트레이터 머리 위에 붙는 이름표 (팀 배지와 달리 누르는 것이 아님)
function OrchestratorLabel() {
  return (
    <div className="flex flex-col items-center rounded-xl border border-link bg-background/95 px-2.5 py-1 text-xs leading-tight whitespace-nowrap shadow-sm">
      <span className="flex items-center gap-1 font-semibold">
        <Network className="size-3.5 text-link" aria-hidden="true" />
        {ORCHESTRATOR.name}
      </span>
      <span className="text-[10px] text-muted-foreground">{ORCHESTRATOR.role}</span>
    </div>
  );
}

// [추가 12/22] 상태 표시: 상태별 색 + 작은 아이콘 + 글자 (색만으로 구분하지 않게)
function StatusBadge({ status }: { status: AgentStatus }) {
  const { label, icon: Icon, className } = STATUS[status];
  return (
    <Badge variant="outline" className={cn("shrink-0 px-1.5 text-[10px]", className)}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}

// [수정 12/21] 3D 캐릭터 머리 위에 붙는 이름표 (예전 점선 원 카드 대신)
// [수정 12/22] selected = 오른쪽 상세에 나오는 담당 에이전트. 파란 테두리와 큰 글자로 더 또렷하게 보여 줌
// [수정 12/23] onClick = 3D 캐릭터를 눌렀을 때와 같은 동작 (누를 수 없는 캐릭터면 undefined)
function AgentLabel({ agent, number, selected, onClick }: { agent: Agent; number: number; selected: boolean; onClick: (() => void) | undefined }) {
  const persona = agent.name === PERSONA_MANAGER;
  const mail = agent.name === MAIL_MANAGER;
  const gamer = agent.name === GAMER;
  const className = cn(
    "flex flex-col items-center gap-1 rounded-xl border bg-background/90 px-2 py-1 text-[11px] leading-tight whitespace-nowrap shadow-sm",
    agent.status === "waiting" && "border-amber-400",
    selected && "border-link bg-background px-2.5 py-1.5 text-xs shadow-md ring-2 ring-link/40",
    onClick && "pointer-events-auto transition-colors hover:bg-muted",
  );
  const content = (
    <>
      <span className={cn("flex items-center gap-1 font-semibold", selected && "font-bold")}>
        {agent.name}
        <span className="font-normal text-muted-foreground">에이전트 {number}</span>
        {mail && (
          <>
            <Mail className="size-3 text-link" aria-hidden="true" />
            <span className="sr-only">메일 관리자</span>
          </>
        )}
        {persona && <Drama className="size-3 text-link" aria-hidden="true" />}
        {gamer && (
          <>
            <Gamepad2 className="size-3 text-link" aria-hidden="true" />
            <span className="sr-only">게이머</span>
          </>
        )}
      </span>
      <StatusBadge status={agent.status} />
      {persona && <span className="text-link">페르소나 관리 →</span>}
      {mail && <span className="text-link">메일함 열기 →</span>}
      {gamer && <span className="text-link">최근 보고 보기 →</span>}
    </>
  );

  // [추가 12/21] 페르소나 관리자 이름표는 페르소나 관리 페이지로 가는 링크 (키보드로도 갈 수 있게. 3D 캐릭터 누르기와 같은 곳)
  // [추가 12/22] 메일 관리자·게이머 이름표는 메일함을 여는 버튼 (메일함은 주소가 없는 같은 페이지 화면이라 링크 대신 버튼)
  if (persona) {
    return (
      <Link href={PERSONA_PATH} className={className}>
        {content}
      </Link>
    );
  }
  return onClick ? (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

// 메일함 머리에 보이는 메일 관리자 ([수정 12/21] 사무실 3D 캐릭터와 같은 색 계열 원)
// [수정 12/21] 페르소나 관리 페이지도 같이 써서 내보내고, 맡은 일(title)을 받음
export function ManagerChip({ agent, title }: { agent: Agent; title: string }) {
  return (
    <span className="flex items-center gap-2 rounded-full border bg-background py-1 pr-3 pl-1 text-xs">
      <span
        aria-hidden="true"
        className={cn("flex size-6 items-center justify-center rounded-full border border-dashed font-bold", colorOf(agent.name))}
      >
        {agent.name.charAt(0)}
      </span>
      <span>
        {title} <span className="font-semibold">{agent.name}</span>
      </span>
    </span>
  );
}

function ApprovalHeader({ approval }: { approval: Approval }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <Badge className="rounded-sm bg-foreground px-1.5 text-[10px] text-background">확인 필요</Badge>
      <span className="font-medium">{approval.agent} 에이전트</span>
      <span className="ml-auto shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
        {approval.time_left} 남음
      </span>
    </div>
  );
}

function ApprovalActions() {
  return (
    <div className="mt-3 flex justify-end gap-2">
      <Button variant="outline" size="sm" className="rounded-full" disabled>
        먼저 검토
      </Button>
      <Button size="sm" className="rounded-full bg-link text-white hover:bg-link/90" disabled>
        승인
      </Button>
    </div>
  );
}

function RoomPanel({ room }: { room: Room }) {
  const leader = room.agents[0];

  return (
    <aside
      aria-label={`${room.name} 상세`}
      className={cn(PANEL, "flex min-h-0 flex-col overflow-y-auto lg:col-span-2 xl:col-span-1")}
    >
      <Tabs defaultValue="detail">
        <TabsList className="w-full rounded-full">
          <TabsTrigger value="detail" className="rounded-full">상세</TabsTrigger>
          <TabsTrigger value="outputs" className="rounded-full">결과물</TabsTrigger>
          <TabsTrigger value="thread" className="rounded-full">대화</TabsTrigger>
        </TabsList>

        <TabsContent value="detail" className="flex flex-col gap-4 pt-2">
          <div className={cn(CARD, "flex flex-col gap-2")}>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn("flex size-7 items-center justify-center rounded-full border text-xs font-bold", colorOf(leader.name))}
              >
                {leader.name.charAt(0)}
              </span>
              <span className="text-sm font-semibold">{leader.name}</span>
              <span className="truncate text-xs text-muted-foreground">{leader.role}</span>
              <span className="ml-auto flex shrink-0">
                <StatusBadge status={leader.status} />
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{leader.note}</p>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className={SECTION_TITLE}>확인 필요</h3>
            {room.approval ? (
              <div className={cn(CARD, "border-info-border bg-info/50")}>
                <ApprovalHeader approval={room.approval} />
                <p className="mt-2 text-sm">{room.approval.message}</p>
                <ApprovalActions />
              </div>
            ) : (
              <p className={cn(CARD, "border-dashed text-xs text-muted-foreground")}>지금은 확인할 일이 없어요.</p>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className={SECTION_TITLE}>지금 실제로 하는 일</h3>
            <ol className="flex flex-col">
              {room.steps.map((step, index) => (
                <StepItem key={`${step.agent}-${step.title}`} step={step} last={index === room.steps.length - 1} />
              ))}
            </ol>
          </section>
        </TabsContent>

        <TabsContent value="outputs" className="flex flex-col gap-2 pt-2">
          {room.outputs.map((output) => (
            <div key={output.title} className={CARD}>
              <p className="text-sm font-semibold">{output.title}</p>
              <p className="text-xs text-muted-foreground">{output.description}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">{output.agent} 에이전트</p>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="thread" className="flex flex-col gap-2 pt-2">
          {room.thread.map((message, index) => (
            <div
              key={`${message.author}-${index}`}
              className={cn(CARD, "text-sm", message.author === "관리자" ? "ml-6 bg-info/50" : "mr-6")}
            >
              <p className="text-xs font-semibold">{message.author}</p>
              <p>{message.text}</p>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </aside>
  );
}

function StepItem({ step, last }: { step: Step; last: boolean }) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last && <span aria-hidden="true" className="absolute top-7 bottom-0 left-3 w-px bg-border" />}
      <StepIcon state={step.state} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
          {step.agent} 에이전트
        </p>
        <p className="text-sm font-medium">{step.title}</p>
        <p className="text-xs text-muted-foreground">{step.description}</p>
        {step.state === "active" && step.progress !== undefined && (
          <div className="mt-2 flex items-center gap-2">
            <Progress value={step.progress} className="h-1.5" aria-label={`${step.title} 진행률`} />
            <span className="shrink-0 text-[11px] text-muted-foreground">{step.progress}%</span>
          </div>
        )}
      </div>
    </li>
  );
}

function StepIcon({ state }: { state: StepState }) {
  return (
    <span
      className={cn(
        "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
        state === "done" && "bg-foreground text-background",
        state === "handoff" && "bg-primary text-primary-foreground",
        state === "active" && "border-2 border-link bg-background",
        state === "pending" && "border-2 border-border bg-background",
      )}
    >
      {state === "done" && <Check className="size-3.5" aria-hidden="true" />}
      {state === "handoff" && <UserRoundCheck className="size-3.5" aria-hidden="true" />}
      {state === "active" && <span aria-hidden="true" className="size-2.5 rounded-full bg-link" />}
      <span className="sr-only">{STEP_LABEL[state]}</span>
    </span>
  );
}
