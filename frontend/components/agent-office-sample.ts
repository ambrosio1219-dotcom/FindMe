import type { LucideIcon } from "lucide-react";
import { Construction, FlaskConical, Megaphone, Rocket, Sparkles } from "lucide-react";

// [추가 12/18] 멀티 에이전트 사무실(components/agent-office.tsx)에 보여 줄 가짜 샘플 데이터
// 아직 실제 에이전트와 연결하지 않았음. 나중에 백엔드 API로 받을 때 그대로 쓰도록 키는 영어 snake_case
// 에이전트 수·결과물 수·라운지 인원은 따로 적지 않고 화면에서 목록 길이로 셈 (같은 값을 두 번 두지 않음)

export type AgentStatus = "ready" | "working" | "waiting";

export type Agent = {
  name: string;
  role: string;
  status: AgentStatus;
  note: string; // 지금 하는 일 한 줄
};

// 사람(관리자)의 승인을 기다리는 일
export type Approval = {
  agent: string;
  message: string;
  time_left: string;
};

// done 끝남 · handoff 다른 에이전트에게서 넘겨받음 · active 진행 중 · pending 곧 진행
export type StepState = "done" | "handoff" | "active" | "pending";

export type Step = {
  agent: string;
  title: string;
  description: string;
  state: StepState;
  progress?: number; // active일 때 진행률(%)
};

export type Output = {
  title: string;
  agent: string;
  description: string;
};

export type ThreadMessage = {
  author: string;
  text: string;
};

export type Room = {
  id: string;
  name: string;
  icon: LucideIcon;
  agents: Agent[]; // 첫 번째가 그 방의 담당(오른쪽 상세 카드·입력창 @이름)
  approval: Approval | null;
  steps: Step[];
  outputs: Output[];
  thread: ThreadMessage[];
};

export const SCHEDULE = { running: 5, total: 6 }; // 일정방: 예약 작업 수
// [추가 12/18] 메일 관리자: 사무실 대표 에이전트 한 명이 메일함(findme@paulrs.com)을 맡는다. 사무실에서 이 캐릭터를 누르면 메일함이 열림. 나중에 분류·답장 초안을 맡길 자리
export const MAIL_MANAGER = "Ara";
// [추가 12/21] 페르소나 관리자: 사주 등 손님을 맞는 페이지의 페르소나(이름·말투·소개)를 맡는다. 사무실에서 이 캐릭터를 누르면 페르소나 관리 페이지(/admin/persona)로 감
export const PERSONA_MANAGER = "Miro";
export const PERSONA_PATH = "/admin/persona";
// [추가 12/23] 게이머: 매일 아침 듀엣(Claude Duet) 루틴이 메일로 보내는 "[개발 보고]"를 맡는다. 사무실에서 이 캐릭터를 누르면 메일함에서 가장 최근 보고가 열림
export const GAMER = "Kai";
// [추가 12/24] 오케스트레이터: 일을 받아 알맞은 팀에 나눠 주고 결과를 모으는 지휘자. 어느 팀에도 속하지 않아 ROOMS에 넣지 않고 라운지(5팀 전체 보기) 앞쪽 지휘석에 둔다
// 백엔드 자리는 backend/hub/orchestrator (아직 뼈대라 실제로 일을 나눠 주지는 않음)
export const ORCHESTRATOR: Agent = {
  name: "헤드헌터",
  role: "오케스트레이터",
  status: "ready",
  note: "맡길 일을 기다리고 있어요. 알맞은 팀을 찾아 나눠 줄게요.",
};

export const ROOMS: Room[] = [
  {
    id: "marketing",
    name: "마케팅팀",
    icon: Megaphone,
    agents: [
      { name: "Ara", role: "메일 관리자", status: "ready", note: "할 일을 기다리는 중이에요. 아래 채팅창에 아무거나 입력해 보세요." },
      { name: "Miro", role: "페르소나 관리자", status: "waiting", note: "출시 문구 승인을 기다리고 있어요." },
      { name: "Remi", role: "데이터 분석가", status: "working", note: "지난달 채널별 성과를 정리하고 있어요." },
    ],
    approval: {
      agent: "Miro",
      message: "9월 채널 계획 초안이 나왔어요. 출시 문구는 게시 전에 승인이 필요해요.",
      time_left: "8분 59초",
    },
    steps: [
      { agent: "Miro", title: "메시지 읽기", description: "요청 내용을 확인했어요.", state: "done" },
      { agent: "Miro", title: "채널 계획 초안 작성", description: "9월 채널별 일정을 정리했어요.", state: "done" },
      { agent: "Miro", title: "Ara에게서 넘겨받음", description: "최근 결과물이 승인됐어요.", state: "handoff" },
      { agent: "Miro", title: "출시 문구 다듬는 중", description: "게시 전 마지막 검토", state: "active", progress: 37 },
      { agent: "Miro", title: "곧 진행", description: "승인되면 예약 게시", state: "pending" },
    ],
    outputs: [
      { title: "9월 채널 계획 초안", agent: "Miro", description: "채널별 게시 일정과 핵심 메시지" },
      { title: "8월 성과 요약", agent: "Remi", description: "채널별 도달·전환 비교" },
    ],
    thread: [
      { author: "관리자", text: "9월 캠페인 채널 계획 세워 줘." },
      { author: "Ara", text: "Miro에게 초안을 맡겼어요. 출시 문구는 승인받은 뒤 게시할게요." },
      { author: "Miro", text: "초안이 준비됐어요. 확인 부탁드려요." },
    ],
  },
  {
    id: "new-project",
    name: "새 프로젝트 리딩팀",
    icon: Rocket,
    agents: [
      { name: "Ara", role: "메일 관리자", status: "ready", note: "새 프로젝트 요청을 기다리고 있어요." },
      { name: "Juno", role: "기획자", status: "working", note: "작업 분해 구조(WBS)를 만들고 있어요." },
      { name: "Theo", role: "일정 관리자", status: "working", note: "마감일에 맞춰 일정을 나누고 있어요." },
    ],
    approval: null,
    steps: [
      { agent: "Juno", title: "요구사항 정리", description: "필요한 기능 12개를 뽑았어요.", state: "done" },
      { agent: "Juno", title: "작업 분해 구조 작성", description: "기능별로 할 일을 나누는 중", state: "active", progress: 62 },
      { agent: "Theo", title: "곧 진행", description: "주 단위 일정표 만들기", state: "pending" },
    ],
    outputs: [{ title: "요구사항 목록", agent: "Juno", description: "기능 12개와 우선순위" }],
    thread: [
      { author: "관리자", text: "5월 말 배포 목표로 계획 잡아 줘." },
      { author: "Ara", text: "Juno와 Theo가 같이 맡았어요." },
    ],
  },
  {
    id: "dev-qa",
    name: "개발·QA팀",
    icon: FlaskConical,
    agents: [
      { name: "Kai", role: "게이머", status: "working", note: "매일 아침 메일로 오는 개발 보고를 챙기고 있어요." },
      { name: "Nova", role: "테스터", status: "working", note: "회귀 테스트를 돌리고 있어요." },
      { name: "Ara", role: "메일 관리자", status: "ready", note: "다음 작업을 기다리고 있어요." },
    ],
    approval: null,
    steps: [
      { agent: "Kai", title: "API 명세 확인", description: "요청·응답 모양을 맞췄어요.", state: "done" },
      { agent: "Nova", title: "Kai에게서 넘겨받음", description: "구현이 끝난 기능을 받았어요.", state: "handoff" },
      { agent: "Nova", title: "회귀 테스트 중", description: "기존 기능이 그대로인지 확인", state: "active", progress: 80 },
    ],
    outputs: [
      { title: "API 명세 초안", agent: "Kai", description: "엔드포인트 3개의 요청·응답" },
      { title: "테스트 계획서", agent: "Nova", description: "정상·오류 상황 18가지" },
    ],
    thread: [
      { author: "관리자", text: "배포 전에 전체 테스트 한 번 돌려 줘." },
      { author: "Nova", text: "지금 돌리고 있어요. 끝나면 결과를 올릴게요." },
    ],
  },
  {
    id: "product-design",
    name: "제품·디자인팀",
    icon: Sparkles,
    agents: [
      { name: "Lumi", role: "디자이너", status: "waiting", note: "시안 선택을 기다리고 있어요." },
      { name: "Juno", role: "기획자", status: "ready", note: "다음 화면 기획을 기다리고 있어요." },
      { name: "Remi", role: "데이터 분석가", status: "working", note: "화면별 사용 기록을 보고 있어요." },
    ],
    approval: {
      agent: "Lumi",
      message: "관리자 화면 시안 두 가지가 준비됐어요. 하나를 골라 주세요.",
      time_left: "23분 10초",
    },
    steps: [
      { agent: "Lumi", title: "참고 화면 모으기", description: "비슷한 서비스 화면 6개를 봤어요.", state: "done" },
      { agent: "Lumi", title: "시안 두 가지 완성", description: "밝은 사무실형과 목록형", state: "done" },
      { agent: "Lumi", title: "곧 진행", description: "고른 시안으로 세부 화면 만들기", state: "pending" },
    ],
    outputs: [{ title: "관리자 화면 시안", agent: "Lumi", description: "사무실형·목록형 두 가지" }],
    thread: [
      { author: "관리자", text: "관리자 첫 화면을 사무실 느낌으로 바꾸고 싶어." },
      { author: "Lumi", text: "시안 두 가지를 올렸어요. 골라 주시면 이어서 할게요." },
    ],
  },
  {
    id: "ops-admin",
    name: "운영·관리팀",
    icon: Construction,
    agents: [
      { name: "Theo", role: "운영 담당", status: "waiting", note: "알림 기준 변경 승인을 기다리고 있어요." },
      { name: "Kai", role: "게이머", status: "working", note: "매일 아침 점검 작업을 손보고 있어요." },
      { name: "Nova", role: "점검 담당", status: "ready", note: "다음 점검 시간을 기다리고 있어요." },
    ],
    approval: {
      agent: "Theo",
      message: "이번 주 서버 비용이 예산의 80%에 닿았어요. 알림 기준을 올릴까요?",
      time_left: "1시간 2분",
    },
    steps: [
      { agent: "Theo", title: "비용 확인", description: "이번 주 사용량을 모았어요.", state: "done" },
      { agent: "Kai", title: "아침 점검 자동화", description: "점검 순서를 다시 짜는 중", state: "active", progress: 45 },
    ],
    outputs: [{ title: "주간 비용 보고", agent: "Theo", description: "서비스별 사용량과 예산 대비" }],
    thread: [
      { author: "Theo", text: "비용이 예산의 80%예요. 알림 기준을 정해 주세요." },
    ],
  },
];
