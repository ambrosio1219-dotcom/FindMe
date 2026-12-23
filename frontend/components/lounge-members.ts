// [수정 12/23] 라운지·작업장에 나타나는 우리 팀 5명의 모습 (예전 18명 캐릭터는 기술 스택이 됨 → components/workshop-stacks.ts)
// id는 Supabase users 표 번호와 같다. 이 파일은 누구나 내려받을 수 있는 화면 코드라 이름을 적지 않는다
// (이름은 백엔드 /workshop/presence가 들어와 있는 팀원 것만 팀원에게 준다)

// hairStyle = office-3d.tsx Hair: 0 올림머리 · 1 양갈래 · 2 단발 · 3 포니테일 · 4 긴 머리
export type LoungeMember = { id: number; hair: string; hairStyle: number };

export const MEMBERS: LoungeMember[] = [
  { id: 9, hair: "#38bdf8", hairStyle: 0 },
  { id: 10, hair: "#3f3f46", hairStyle: 3 },
  { id: 11, hair: "#be185d", hairStyle: 2 },
  { id: 12, hair: "#78350f", hairStyle: 1 },
  { id: 13, hair: "#f97316", hairStyle: 4 },
];
