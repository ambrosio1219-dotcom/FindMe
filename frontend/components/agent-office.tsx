"use client";

import { useState } from "react";
import {
  AlarmClock,
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  Coffee,
  Mail,
  MoreVertical,
  Palette,
  Paperclip,
  Plus,
  Send,
  SlidersHorizontal,
  UserRoundCheck,
} from "lucide-react";
import { cn } from "cn";

import { BrandMark } from "@/components/brand-mark";
import { MailInbox } from "@/components/mail-inbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MAIL_MANAGER,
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
// 캐릭터는 아직 없어서 에이전트마다 카드만 둠. 카드의 점선 원 자리에 나중에 캐릭터를 넣음
// [추가 12/18] 메일함: 왼쪽 아이콘 줄(큰 화면)이나 채팅방 목록의 메일함 카드를 누르면 사무실 자리에 메일함(components/mail-inbox.tsx)이 나옴

type View = "office" | "mail";

const STATUS_LABEL: Record<AgentStatus, string> = { ready: "준비됨", working: "작업 중", waiting: "승인 대기" };
const STATUS_DOT: Record<AgentStatus, string> = { ready: "bg-primary", working: "bg-link", waiting: "bg-amber-500" };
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
const ROOM_ICON_COLORS = ["text-orange-500", "text-sky-500", "text-emerald-600", "text-violet-500", "text-amber-500"];
// 사무실 장면에서 에이전트 카드 자리 (장면 기준 위치, 앞에서부터 1·2·3번 에이전트)
const SEATS = ["left-[30%] top-[52%]", "left-[54%] top-[70%]", "left-[77%] top-[54%]"];

const AGENT_TOTAL = new Set(ROOMS.flatMap((room) => room.agents.map((agent) => agent.name))).size;
const MAIL_MANAGER_AGENT = ROOMS.flatMap((room) => room.agents).find((agent) => agent.name === MAIL_MANAGER);

function colorOf(name: string) {
  return AGENT_COLORS[name] ?? "border-border bg-muted text-foreground";
}

function countText(room: Room) {
  return `에이전트 ${room.agents.length}명 · 결과물 ${room.outputs.length}개`;
}

export function AgentOffice() {
  const [roomId, setRoomId] = useState(ROOMS[0].id);
  const [view, setView] = useState<View>("office");
  const room = ROOMS.find((item) => item.id === roomId) ?? ROOMS[0];

  return (
    <div className="flex-1 bg-muted/70 p-3 font-sans md:p-4">
      <div className="mx-auto grid w-full max-w-[1600px] gap-3 lg:grid-cols-[16rem_minmax(0,1fr)] xl:h-[calc(100svh-6rem)] xl:min-h-[680px] xl:grid-cols-[3.5rem_16rem_minmax(0,1fr)_19rem]">
        <IconRail view={view} onChange={setView} />
        {view === "mail" ? (
          <MailInbox
            manager={MAIL_MANAGER_AGENT && <ManagerChip agent={MAIL_MANAGER_AGENT} />}
            onBack={() => setView("office")}
            className="lg:col-span-2 xl:col-span-3"
          />
        ) : (
          <>
            <RoomList selectedId={room.id} onSelect={setRoomId} onOpenMail={() => setView("mail")} />
            <OfficeScene room={room} />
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
    <nav aria-label="관리자 메뉴" className="hidden flex-col items-center gap-6 rounded-2xl bg-background/80 py-4 shadow-sm xl:flex">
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
  onSelect,
  onOpenMail,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
  onOpenMail: () => void;
}) {
  const position = ROOMS.findIndex((room) => room.id === selectedId) + 1;

  return (
    <aside aria-label="채팅방" className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl bg-background/80 p-3 shadow-sm">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" disabled aria-label="뒤로 (준비 중)">
          <ChevronLeft aria-hidden="true" />
        </Button>
        <h1 className="text-lg font-semibold">채팅방</h1>
      </div>

      <InfoCard icon={<Coffee className="size-6 text-amber-700" aria-hidden="true" />} title="라운지">
        활동 중인 팀 {ROOMS.length}개 · 근무 중 에이전트 {AGENT_TOTAL}명
      </InfoCard>
      <InfoCard icon={<AlarmClock className="size-6 text-red-500" aria-hidden="true" />} title="일정방">
        {SCHEDULE.running}개 진행 중 · 전체 {SCHEDULE.total}개
      </InfoCard>
      {/* 메일함 입구 (작은 화면에는 왼쪽 아이콘 줄이 없어서 여기에도 둠) */}
      <button
        type="button"
        onClick={onOpenMail}
        className="flex items-center gap-3 rounded-xl border bg-background p-3 text-left shadow-xs transition-colors hover:bg-accent"
      >
        <Mail className="size-6 shrink-0 text-link" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold">메일함</span>
          <span className="block text-xs text-muted-foreground">메일 관리자 {MAIL_MANAGER} 에이전트 · 읽기와 쓰기</span>
        </span>
      </button>

      <div className="mt-2 flex items-center justify-between px-1 text-xs font-medium text-muted-foreground">
        <h2>방 목록</h2>
        <span>
          {position} / {ROOMS.length}
        </span>
      </div>
      <Button variant="outline" size="sm" className="rounded-full" disabled>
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
                className={cn(
                  "relative flex w-full items-center gap-3 rounded-xl border bg-background p-3 text-left transition-colors hover:bg-accent",
                  selected && "border-link ring-2 ring-link/20",
                )}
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
    </aside>
  );
}

function InfoCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-background p-3 shadow-xs">
      {icon}
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

function OfficeScene({ room }: { room: Room }) {
  const leader = room.agents[0];

  return (
    <section aria-label={`${room.name} 사무실`} className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl p-2 md:p-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{room.name}</h2>
          <p className="text-sm text-muted-foreground">{countText(room)}</p>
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
        <div className="relative h-full min-h-[440px] min-w-[600px]">
          <OfficeFloor />
          {room.agents.slice(0, SEATS.length).map((agent, index) => (
            <AgentCard key={agent.name} agent={agent} number={index + 1} seat={SEATS[index]} />
          ))}
          {room.approval && (
            <div className="absolute top-0 left-1/2 w-80 -translate-x-1/2 rounded-2xl border-2 border-foreground bg-background p-3 shadow-lg">
              <ApprovalHeader approval={room.approval} />
              <p className="mt-2 text-sm">{room.approval.message}</p>
              <ApprovalActions />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" className="rounded-full bg-background" disabled>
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
        <Badge className="shrink-0 rounded-full bg-foreground text-background">@{leader.name}</Badge>
        <Input
          disabled
          aria-label={`${leader.name}에게 보낼 메시지`}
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

// 위에서 비스듬히 내려다본 사무실 바닥과 가구 (그림이라 화면 읽기 프로그램에는 숨김)
function OfficeFloor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[16%] bottom-0 flex items-center justify-center">
      <div className="relative aspect-square w-[min(58%,26rem)] rounded-[2rem] border border-r-[14px] border-b-[14px] border-r-muted-foreground/15 border-b-muted-foreground/25 bg-background shadow-2xl [transform:rotateX(58deg)_rotateZ(45deg)]">
        {/* 화이트보드 */}
        <div className="absolute top-[6%] left-[8%] h-[3%] w-[40%] rounded-full bg-muted-foreground/30" />
        {/* 둥근 회의 테이블 */}
        <div className="absolute top-[22%] left-[10%] size-[24%] rounded-full border bg-muted" />
        {/* 가운데 책상 네 개 */}
        <div className="absolute top-[20%] left-[44%] grid h-[28%] w-[36%] grid-cols-2 gap-[6%]">
          <div className="rounded-md border bg-muted" />
          <div className="rounded-md border bg-muted" />
          <div className="rounded-md border bg-muted" />
          <div className="rounded-md border bg-muted" />
        </div>
        {/* 오른쪽 책상 */}
        <div className="absolute top-[58%] right-[8%] h-[16%] w-[18%] rounded-md border bg-muted" />
        {/* 소파 */}
        <div className="absolute bottom-[8%] left-[30%] h-[12%] w-[34%] rounded-xl border bg-muted" />
        {/* 화분 */}
        <div className="absolute top-[6%] right-[8%] size-[10%] rounded-full border border-green-300 bg-green-200" />
        <div className="absolute bottom-[34%] left-[6%] size-[9%] rounded-full border border-green-300 bg-green-200" />
        <div className="absolute right-[10%] bottom-[8%] size-[9%] rounded-full border border-green-300 bg-green-200" />
      </div>
    </div>
  );
}

function AgentCard({ agent, number, seat }: { agent: Agent; number: number; seat: string }) {
  return (
    <div
      className={cn(
        "absolute flex w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-2xl border bg-background/95 p-2 shadow-md",
        seat,
        agent.status === "waiting" && "border-amber-400 ring-2 ring-amber-400/30",
      )}
    >
      {/* 캐릭터 자리 (캐릭터는 나중에 추가) */}
      <span
        aria-hidden="true"
        className={cn("flex size-14 items-center justify-center rounded-full border-2 border-dashed text-xl font-bold", colorOf(agent.name))}
      >
        {agent.name.charAt(0)}
      </span>
      <p className="text-xs font-semibold">
        {agent.name} <span className="font-normal text-muted-foreground">에이전트 {number}</span>
      </p>
      {agent.name === MAIL_MANAGER && (
        <Badge variant="outline" className="gap-1 px-1.5 text-[10px] text-link">
          <Mail className="size-3" aria-hidden="true" />
          메일 관리자
        </Badge>
      )}
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <span aria-hidden="true" className={cn("size-1.5 rounded-full", STATUS_DOT[agent.status])} />
        {STATUS_LABEL[agent.status]}
      </p>
    </div>
  );
}

// 메일함 머리에 보이는 메일 관리자 (사무실 카드와 같은 색 원, 캐릭터는 나중에)
function ManagerChip({ agent }: { agent: Agent }) {
  return (
    <span className="flex items-center gap-2 rounded-full border bg-background py-1 pr-3 pl-1 text-xs">
      <span
        aria-hidden="true"
        className={cn("flex size-6 items-center justify-center rounded-full border border-dashed font-bold", colorOf(agent.name))}
      >
        {agent.name.charAt(0)}
      </span>
      <span>
        메일 관리자 <span className="font-semibold">{agent.name}</span>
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
      className="flex min-h-0 flex-col overflow-y-auto rounded-2xl bg-background/80 p-3 shadow-sm lg:col-span-2 xl:col-span-1"
    >
      <Tabs defaultValue="detail">
        <TabsList className="w-full rounded-full">
          <TabsTrigger value="detail" className="rounded-full">상세</TabsTrigger>
          <TabsTrigger value="outputs" className="rounded-full">결과물</TabsTrigger>
          <TabsTrigger value="thread" className="rounded-full">대화</TabsTrigger>
        </TabsList>

        <TabsContent value="detail" className="flex flex-col gap-5 pt-2">
          <div className="flex flex-col gap-2 rounded-xl border bg-background p-3">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn("flex size-7 items-center justify-center rounded-full border text-xs font-bold", colorOf(leader.name))}
              >
                {leader.name.charAt(0)}
              </span>
              <span className="text-sm font-semibold">{leader.name}</span>
              <span className="truncate text-xs text-muted-foreground">{leader.role}</span>
              <Badge variant="outline" className="ml-auto shrink-0 text-[10px]">
                {STATUS_LABEL[leader.status]}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">{leader.note}</p>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground">확인 필요</h3>
            {room.approval ? (
              <div className="rounded-xl border border-info-border bg-info/50 p-3">
                <ApprovalHeader approval={room.approval} />
                <p className="mt-2 text-sm">{room.approval.message}</p>
                <ApprovalActions />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">지금은 확인할 일이 없어요.</p>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold text-muted-foreground">지금 실제로 하는 일</h3>
            <ol className="flex flex-col">
              {room.steps.map((step, index) => (
                <StepItem key={`${step.agent}-${step.title}`} step={step} last={index === room.steps.length - 1} />
              ))}
            </ol>
          </section>
        </TabsContent>

        <TabsContent value="outputs" className="flex flex-col gap-2 pt-2">
          {room.outputs.map((output) => (
            <div key={output.title} className="rounded-xl border bg-background p-3">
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
              className={cn(
                "rounded-xl border p-3 text-sm",
                message.author === "관리자" ? "ml-6 bg-info/50" : "mr-6 bg-background",
              )}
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
