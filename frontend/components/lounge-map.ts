import { VIEW_HEADING, headingTo, type Errand, type Idle, type RoomMap, type Spot } from "@/components/office-motion";

// [추가 12/22] 라운지 지도: 역할 캐릭터 6명이 앉는 자리, 걷는 길, 볼일 자리 (움직임 계산은 office-motion.ts, 그리기는 lounge-3d.tsx)
// 저마다 작은 카펫에 앉아 있다가 통로로 걸어서 카페·책장·게시판·소파·화분에 다녀온다
// [수정 12/24] 스택 분야 카펫 5개를 역할 자리 6개로 바꾸고, 들어온 팀원이 앉는 카펫(MEMBER_CIRCLE)을 한가운데로 옮김
// 가구를 옮기면 여기 자리·지점도 같이 고친다

export const FLOOR_HALF: [number, number] = [11.7, 8.3]; // 바닥 [가로, 세로]의 절반

// 역할 자리 (workshop-roles.ts ROLES와 같은 순서). 팀원 카펫을 둘러싸고 모두 카메라 쪽을 보고 앉는다
export const ROLE_SEATS: Spot[] = [
  { x: -6.4, z: -3.2, heading: VIEW_HEADING }, // 아키텍트
  { x: 0, z: -4.1, heading: VIEW_HEADING }, // DBA
  { x: 6.4, z: -3.2, heading: VIEW_HEADING }, // 디벨로퍼
  { x: -6.4, z: 3.2, heading: VIEW_HEADING }, // 오퍼레이터
  { x: 0, z: 4.1, heading: VIEW_HEADING }, // 퍼블리셔
  { x: 6.4, z: 3.2, heading: VIEW_HEADING }, // 데브옵스
];
const STAND_UP = 0.46; // 일어선 자리: 방석에서 앞(카메라 쪽)으로 x·z 이만큼

// 들어온 팀원이 앉는 카펫 (lounge-members.ts의 순서대로 앉음)
export const MEMBER_CIRCLE = { x: 0, z: 0, seats: [54, 126, 198, 270, 342] }; // 자리마다 가운데를 보는 방향(도, 0 = +z 쪽)
const SEAT_RADIUS = 1.75; // 카펫 가운데에서 앉는 자리까지

const nodes: Record<string, [number, number]> = {};
const links: [string, string][] = [];
const errands: Record<string, Errand> = {};

// 통로: 가로 세 줄(뒤·가운데·앞)과 세로 네 줄. 가운데 줄은 팀원 카펫이 있는 한가운데에서 끊긴다
const COLUMNS = [-9.5, -6.4, -3.2, 0, 3.2, 6.4, 9.5];
const lane = (x: number, z: number) => `lane ${x} ${z}`;
for (const [z, columns] of [[-6, COLUMNS], [0, COLUMNS.slice(0, 3)], [0, COLUMNS.slice(4)], [6, COLUMNS]] as const) {
  columns.forEach((x, index) => {
    nodes[lane(x, z)] = [x, z];
    if (index > 0) links.push([lane(columns[index - 1], z), lane(x, z)]);
  });
}
for (const x of [-9.5, -3.2, 3.2, 9.5]) {
  for (const [back, z, front] of [[-6, -3.1, 0], [0, 3.1, 6]]) {
    nodes[lane(x, z)] = [x, z];
    links.push([lane(x, back), lane(x, z)], [lane(x, z), lane(x, front)]);
  }
}

// 역할 자리에서는 앞으로 일어나 오른쪽 통로나 바로 앞 통로로 나간다 (방석을 넘지 않게)
ROLE_SEATS.forEach(({ x, z }, index) => {
  const seat = `seat${index}`;
  nodes[seat] = [x + STAND_UP, z + STAND_UP];
  const right = COLUMNS[COLUMNS.indexOf(x) + 1];
  links.push([seat, lane(right, z < 0 ? -3.1 : 3.1)]);
  const front = lane(x, z < 0 ? 0 : 6);
  if (nodes[front]) links.push([seat, front]);
});

function around([x, z]: [number, number], degrees: number, radius: number): [number, number] {
  const angle = (degrees * Math.PI) / 180;
  return [x + Math.sin(angle) * radius, z + Math.cos(angle) * radius];
}

// 볼일: 모두 통로에서 갈라진 막다른 자리라, 서 있어도 남의 길을 막지 않는다
function addErrand(name: string, spot: [number, number], from: string, errand: Errand) {
  nodes[name] = spot;
  links.push([name, from]);
  errands[name] = errand;
}
const BACK = Math.PI; // 뒤쪽 벽을 봄
[5.2, 6.4, 7.6].forEach((x) => addErrand(`cafe ${x}`, [x, -6.95], lane(6.4, -6), { heading: BACK, action: "sort", seconds: [3, 5] }));
[-7.1, -5.7].forEach((x) => addErrand(`shelf ${x}`, [x, -6.95], lane(-6.4, -6), { heading: BACK, action: "care", seconds: [3, 5] }));
[-0.7, 0.7].forEach((x) => addErrand(`board ${x}`, [x, -6.95], lane(0, -6), { heading: BACK, action: "draw", seconds: [3, 5] }));
[-0.8, 0.8].forEach((z) =>
  addErrand(`sofa ${z}`, [-10.35, z], lane(-9.5, 0), { heading: Math.PI / 2, action: "rest", seconds: [5, 8], sitAt: [-11.07, z] }),
);
[-3.1, 3.1].forEach((z) => addErrand(`plant ${z}`, [10.35, z], lane(9.5, z), { heading: Math.PI / 2, action: "care", seconds: [2.5, 4] }));
[-3.2, 3.2].forEach((x) => addErrand(`greet ${x}`, [x, 7], lane(x, 6), { heading: VIEW_HEADING, action: "wave", seconds: [2.4, 3.2] }));

// 자리에서는 서로 얘기하거나 쉰다
const SITTING: Idle = {
  choices: [
    { action: "chat", weight: 5, seconds: [2.5, 4.5] },
    { action: "look", weight: 2, seconds: [2, 3.5] },
    { action: "beckon", weight: 2, seconds: [1.8, 2.4] },
    { action: "shift", weight: 2, seconds: [2.5, 3.5] },
    { action: "stretch", weight: 1, seconds: [2.2, 2.8] },
    { action: "wave", weight: 1, seconds: [2, 2.6] },
  ],
  turns: [14, 22],
  first: "look",
  expecting: "look",
};

export const LOUNGE_MAP: RoomMap = {
  seats: ROLE_SEATS,
  nodes,
  links,
  errands,
  idle: { ready: SITTING, working: SITTING, waiting: SITTING },
};

// 팀원 카펫: 볼일이 없어서 걸어 다니지 않고 자기 자리에 앉아 있다 (들어온 사람만 그리므로, 없는 사람이 길을 막지 않게)
export const MEMBER_SEATS: Spot[] = MEMBER_CIRCLE.seats.map((degrees, group) => {
  const center: [number, number] = [MEMBER_CIRCLE.x, MEMBER_CIRCLE.z];
  const [x, z] = around(center, degrees, SEAT_RADIUS);
  return { x, z, heading: headingTo([x, z], center), group }; // 무리를 따로 두어 자리에 없는 사람에게 말을 걸지 않음
});
export const MEMBER_MAP: RoomMap = {
  seats: MEMBER_SEATS,
  nodes: Object.fromEntries(MEMBER_SEATS.map(({ x, z }, index): [string, [number, number]] => [`seat${index}`, [x, z]])),
  links: [],
  errands: {},
  idle: { ready: SITTING, working: SITTING, waiting: SITTING },
};
