// [추가 12/23] 라운지에서 고르는 기술 스택
// [수정 12/24] 큰 틀인 역할 6개를 캐릭터로 두고, 고른 역할 안에서 스택을 여러 개 고르게 바꿈 (예전에는 스택 18개가 캐릭터였고 하나만 고름)
// RoleId·StackId는 백엔드 backend/spokes/workspace/workshop/domain/constants/의 workshop_role.py·workshop_stack.py와 같게 맞춘다 (목록에 없으면 422)
// 역할마다 고를 수 있는 스택은 아래 ROLES의 stacks만 고치면 된다. 같은 스택이 여러 역할에 있어도 됨

export type RoleId = "architect" | "dba" | "developer" | "operator" | "publisher" | "devops";

export type StackId =
  | "nextjs" | "typescript" | "zustand" | "flutter"
  | "html" | "css" | "tailwindcss" | "shadcn_ui" | "figma"
  | "python" | "fastapi" | "pydantic"
  | "sql" | "postgresql" | "supabase"
  | "pandas" | "scikit_learn" | "spark" | "langchain" | "langgraph"
  | "aws" | "vercel" | "cloudflare" | "linux"
  | "docker" | "kubernetes" | "github_actions" | "terraform"
  | "sentry" | "grafana" | "prometheus";

export const STACK_NAMES: Record<StackId, string> = {
  nextjs: "Next.js", typescript: "TypeScript", zustand: "Zustand", flutter: "Flutter",
  html: "HTML", css: "CSS", tailwindcss: "Tailwind CSS", shadcn_ui: "shadcn/ui", figma: "Figma",
  python: "Python", fastapi: "FastAPI", pydantic: "Pydantic",
  sql: "SQL", postgresql: "PostgreSQL", supabase: "Supabase",
  pandas: "Pandas", scikit_learn: "scikit-learn", spark: "Spark", langchain: "LangChain", langgraph: "LangGraph",
  aws: "AWS", vercel: "Vercel", cloudflare: "Cloudflare", linux: "Linux",
  docker: "Docker", kubernetes: "Kubernetes", github_actions: "GitHub Actions", terraform: "Terraform",
  sentry: "Sentry", grafana: "Grafana", prometheus: "Prometheus",
};

// 역할을 알아볼 수 있는 머리 장식: 안전모 · 학사모 · 마법사 모자 · 헤드폰 · 별 · 방울 모자 (그리기는 lounge-3d.tsx)
export type Headwear = "helmet" | "scholar" | "wizard" | "headphones" | "star" | "nightcap";

export type Role = {
  id: RoleId;
  name: string;
  duty: string;
  stacks: StackId[];
  hair: string;
  hairStyle: number; // office-3d.tsx Hair: 0 올림머리 · 1 양갈래 · 2 단발 · 3 포니테일 · 4 긴 머리
  headwear: Headwear;
  // 라운지 색: 옷·머리 장식·카펫(3D)과 목록의 동그라미(dot)를 같은 계열로 · uniform = 작업장에서 이 역할이 입는 옷
  shirt: string;
  accent: string;
  rug: string;
  dot: string;
  uniform: string;
};

export const ROLES: Role[] = [
  {
    id: "architect", name: "아키텍트", duty: "전체 구조를 정해요", stacks: ["nextjs", "fastapi", "postgresql", "langgraph", "aws"],
    hair: "#78350f", hairStyle: 2, headwear: "helmet", shirt: "#fca5a5", accent: "#ef4444", rug: "#fee2e2", dot: "bg-red-400", uniform: "#e5734f",
  },
  {
    id: "dba", name: "DBA", duty: "데이터를 지켜요", stacks: ["sql", "postgresql", "supabase", "pandas", "spark"],
    hair: "#475569", hairStyle: 4, headwear: "scholar", shirt: "#93c5fd", accent: "#2563eb", rug: "#dbeafe", dot: "bg-blue-400", uniform: "#4f8fd0",
  },
  {
    id: "developer", name: "디벨로퍼", duty: "기능을 만들어요",
    stacks: ["python", "fastapi", "pydantic", "typescript", "nextjs", "zustand", "flutter", "langchain", "langgraph", "scikit_learn"],
    hair: "#0f766e", hairStyle: 3, headwear: "wizard", shirt: "#86efac", accent: "#15803d", rug: "#dcfce7", dot: "bg-green-400", uniform: "#3fa37a",
  },
  {
    id: "operator", name: "오퍼레이터", duty: "서비스를 지켜봐요", stacks: ["linux", "cloudflare", "sentry", "grafana", "prometheus"],
    hair: "#27272a", hairStyle: 1, headwear: "headphones", shirt: "#c4b5fd", accent: "#7c3aed", rug: "#ede9fe", dot: "bg-violet-400", uniform: "#8b7bd8",
  },
  {
    id: "publisher", name: "퍼블리셔", duty: "화면을 꾸며요", stacks: ["html", "css", "tailwindcss", "shadcn_ui", "figma"],
    hair: "#be185d", hairStyle: 0, headwear: "star", shirt: "#f9a8d4", accent: "#db2777", rug: "#fce7f3", dot: "bg-pink-400", uniform: "#c16bb5",
  },
  {
    id: "devops", name: "데브옵스", duty: "배포를 자동화해요", stacks: ["docker", "kubernetes", "github_actions", "terraform", "aws", "vercel"],
    hair: "#b45309", hairStyle: 4, headwear: "nightcap", shirt: "#fcd34d", accent: "#d97706", rug: "#fef3c7", dot: "bg-amber-400", uniform: "#d39b2f",
  },
];

export function roleOf(id: RoleId): Role {
  return ROLES.find((role) => role.id === id)!;
}

export function stackNames(ids: StackId[]): string {
  return ids.map((id) => STACK_NAMES[id]).join(", ");
}
