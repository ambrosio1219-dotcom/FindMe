// [추가 12/23] 라운지에서 고르는 기술 스택 18개. 스택을 고르면 그 분야의 역할을 맡고, 작업장에서 AI 3명이 나머지 역할을 채운다
// StackId는 백엔드 backend/spokes/workspace/workshop/domain/constants/workshop_stack.py와 같게 맞춘다 (목록에 없는 스택은 422)
// STACK_GROUPS의 순서와 인원은 components/lounge-map.ts CIRCLES(카펫)와 같다. 스택을 더하면 그 파일의 자리도 늘린다

export type RoleCode = "AA" | "DBA" | "DEV" | "FE";
export type Role = { code: RoleCode; label: string; shirt: string };

export const ROLES: Role[] = [
  { code: "AA", label: "아키텍트", shirt: "#e5734f" },
  { code: "DBA", label: "데이터베이스 관리자", shirt: "#4f8fd0" },
  { code: "DEV", label: "개발자", shirt: "#3fa37a" },
  { code: "FE", label: "프론트엔드", shirt: "#c16bb5" },
];

export type StackId =
  | "nextjs" | "typescript" | "tailwindcss" | "shadcn_ui" | "zustand" | "flutter"
  | "python" | "fastapi" | "pydantic"
  | "postgresql" | "supabase"
  | "pandas" | "scikit_learn" | "spark" | "langchain" | "langgraph"
  | "aws" | "vercel";

// 분야를 알아볼 수 있는 머리 장식: 프론트·앱 별 · 백엔드 헤드폰 · DB 학사모 · 데이터·AI 마법사 모자 · 클라우드 방울 모자
export type Headwear = "star" | "headphones" | "scholar" | "wizard" | "nightcap";

// hairStyle = office-3d.tsx Hair: 0 올림머리 · 1 양갈래 · 2 단발 · 3 포니테일 · 4 긴 머리
type StackLook = { id: StackId; name: string; hair: string; hairStyle: number };
// 색: 옷·머리 장식·카펫(3D)과 목록의 동그라미(dot)를 같은 계열로
type StackGroup = { name: string; role: RoleCode; headwear: Headwear; shirt: string; accent: string; rug: string; dot: string; stacks: StackLook[] };

export const STACK_GROUPS: StackGroup[] = [
  {
    name: "프론트·앱", role: "FE", headwear: "star", shirt: "#f9a8d4", accent: "#db2777", rug: "#fce7f3", dot: "bg-pink-400",
    stacks: [
      { id: "nextjs", name: "Next.js", hair: "#27272a", hairStyle: 2 },
      { id: "typescript", name: "TypeScript", hair: "#3178c6", hairStyle: 3 },
      { id: "tailwindcss", name: "Tailwind CSS", hair: "#38bdf8", hairStyle: 4 },
      { id: "shadcn_ui", name: "shadcn/ui", hair: "#a1a1aa", hairStyle: 0 },
      { id: "zustand", name: "Zustand", hair: "#92400e", hairStyle: 1 },
      { id: "flutter", name: "Flutter", hair: "#0369a1", hairStyle: 2 },
    ],
  },
  {
    name: "백엔드", role: "DEV", headwear: "headphones", shirt: "#86efac", accent: "#15803d", rug: "#dcfce7", dot: "bg-green-400",
    stacks: [
      { id: "python", name: "Python", hair: "#eab308", hairStyle: 1 },
      { id: "fastapi", name: "FastAPI", hair: "#0d9488", hairStyle: 3 },
      { id: "pydantic", name: "Pydantic", hair: "#be185d", hairStyle: 2 },
    ],
  },
  {
    name: "DB", role: "DBA", headwear: "scholar", shirt: "#93c5fd", accent: "#2563eb", rug: "#dbeafe", dot: "bg-blue-400",
    stacks: [
      { id: "postgresql", name: "PostgreSQL", hair: "#475569", hairStyle: 4 },
      { id: "supabase", name: "Supabase", hair: "#16a34a", hairStyle: 0 },
    ],
  },
  {
    name: "데이터·AI", role: "DEV", headwear: "wizard", shirt: "#c4b5fd", accent: "#7c3aed", rug: "#ede9fe", dot: "bg-violet-400",
    stacks: [
      { id: "pandas", name: "Pandas", hair: "#3f3f46", hairStyle: 0 },
      { id: "scikit_learn", name: "scikit-learn", hair: "#f97316", hairStyle: 2 },
      { id: "spark", name: "Spark", hair: "#ef4444", hairStyle: 3 },
      { id: "langchain", name: "LangChain", hair: "#78350f", hairStyle: 1 },
      { id: "langgraph", name: "LangGraph", hair: "#0f766e", hairStyle: 4 },
    ],
  },
  {
    name: "클라우드", role: "AA", headwear: "nightcap", shirt: "#fcd34d", accent: "#d97706", rug: "#fef3c7", dot: "bg-amber-400",
    stacks: [
      { id: "aws", name: "AWS", hair: "#b45309", hairStyle: 2 },
      { id: "vercel", name: "Vercel", hair: "#1f2937", hairStyle: 4 },
    ],
  },
];

export type Stack = StackLook & { group: StackGroup };
export const STACKS: Stack[] = STACK_GROUPS.flatMap((group) => group.stacks.map((stack) => ({ ...stack, group })));

export function stackOf(id: StackId): Stack {
  return STACKS.find((stack) => stack.id === id)!;
}

// 스택을 고른 사람이 맡는 역할과, AI가 채우는 나머지 세 역할
export function teamRoles(id: StackId): { mine: Role; ai: Role[] } {
  const { role } = stackOf(id).group;
  return { mine: ROLES.find(({ code }) => code === role)!, ai: ROLES.filter(({ code }) => code !== role) };
}
