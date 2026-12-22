// [추가 12/22] 라운지(app/lounge/page.tsx) 캐릭터 18명
// 누구나 들어오는 화면이라 실명과 이메일은 두지 않는다. 이름은 새로 지은 캐릭터 별명이고, id·팀·역할만 Supabase users 표(관리자 주소록)와 같다
// 자리는 이 순서대로 components/lounge-map.ts의 자리에 앉는다. 사람을 늘리면 그 파일의 자리도 늘린다

// 역할을 알아볼 수 있는 머리 장식: 타로 마법사 모자 · 꿈해몽 수면 모자 · 수비학 학사모 · 별자리 별 · 성격유형 헤드폰 · 궁합 하트 · 사주팔자 갓
export type Headwear = "wizard" | "nightcap" | "scholar" | "star" | "headphones" | "heart" | "gat";

export type LoungeMember = {
  id: number;
  name: string;
  team: string;
  role: string;
  headwear: Headwear;
  hair: string;
  hairStyle: number; // office-3d.tsx Hair: 0 올림머리 · 1 양갈래 · 2 단발 · 3 포니테일 · 4 긴 머리
};

export const MEMBERS: LoungeMember[] = [
  { id: 1, name: "Haru", team: "1팀", role: "타로", headwear: "wizard", hair: "#92400e", hairStyle: 4 },
  { id: 2, name: "Bomi", team: "1팀", role: "꿈해몽", headwear: "nightcap", hair: "#f472b6", hairStyle: 1 },
  { id: 3, name: "Sol", team: "1팀", role: "수비학", headwear: "scholar", hair: "#3f3f46", hairStyle: 2 },
  { id: 4, name: "Dani", team: "1팀", role: "별자리", headwear: "star", hair: "#fb923c", hairStyle: 0 },
  { id: 5, name: "Rin", team: "2팀", role: "타로", headwear: "wizard", hair: "#ef4444", hairStyle: 1 },
  { id: 6, name: "Leo", team: "2팀", role: "성격유형", headwear: "headphones", hair: "#a16207", hairStyle: 2 },
  { id: 7, name: "Mina", team: "2팀", role: "꿈해몽", headwear: "nightcap", hair: "#7c3aed", hairStyle: 4 },
  { id: 8, name: "Timo", team: "2팀", role: "별자리", headwear: "star", hair: "#0f766e", hairStyle: 3 },
  { id: 9, name: "Noa", team: "3팀", role: "성격유형", headwear: "headphones", hair: "#38bdf8", hairStyle: 0 },
  { id: 10, name: "Hani", team: "3팀", role: "타로", headwear: "wizard", hair: "#3f3f46", hairStyle: 3 },
  { id: 11, name: "Eden", team: "3팀", role: "궁합", headwear: "heart", hair: "#be185d", hairStyle: 2 },
  { id: 12, name: "Suri", team: "3팀", role: "꿈 해몽", headwear: "nightcap", hair: "#78350f", hairStyle: 1 },
  { id: 13, name: "Jude", team: "3팀", role: "수비학", headwear: "scholar", hair: "#f97316", hairStyle: 4 },
  { id: 14, name: "Luka", team: "4팀", role: "별자리 운세", headwear: "star", hair: "#475569", hairStyle: 2 },
  { id: 15, name: "Coco", team: "4팀", role: "궁합", headwear: "heart", hair: "#db2777", hairStyle: 1 },
  { id: 16, name: "Ellie", team: "4팀", role: "꿈해몽", headwear: "nightcap", hair: "#eab308", hairStyle: 4 },
  { id: 17, name: "Finn", team: "4팀", role: "성격 유형 검사", headwear: "headphones", hair: "#16a34a", hairStyle: 3 },
  { id: 18, name: "Sage", team: "0팀", role: "사주팔자", headwear: "gat", hair: "#1f2937", hairStyle: 2 },
];

// 팀 색: 옷·머리 장식·카펫(3D)과 목록의 동그라미(dot)를 같은 계열로
export const TEAMS: Record<string, { shirt: string; accent: string; rug: string; dot: string }> = {
  "0팀": { shirt: "#fda4af", accent: "#e11d48", rug: "#ffe4e6", dot: "bg-rose-400" },
  "1팀": { shirt: "#93c5fd", accent: "#2563eb", rug: "#dbeafe", dot: "bg-blue-400" },
  "2팀": { shirt: "#86efac", accent: "#15803d", rug: "#dcfce7", dot: "bg-green-400" },
  "3팀": { shirt: "#fcd34d", accent: "#d97706", rug: "#fef3c7", dot: "bg-amber-400" },
  "4팀": { shirt: "#c4b5fd", accent: "#7c3aed", rug: "#ede9fe", dot: "bg-violet-400" },
};
