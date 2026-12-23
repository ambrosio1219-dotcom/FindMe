import { VIEW_HEADING, headingTo, type Errand, type Idle, type RoomMap, type Spot } from "@/components/office-motion";

// [추가 12/22] 라운지 지도: 스택 캐릭터 18명이 앉는 자리, 걷는 길, 볼일 자리 (움직임 계산은 office-motion.ts, 그리기는 lounge-3d.tsx)
// 분야마다 둥근 카펫에 둘러앉고, 카펫 사이 통로로 걸어서 카페·책장·게시판·소파·화분에 다녀온다
// [수정 12/23] 팀 카펫을 기술 스택 분야 카펫으로 바꾸고, 앞쪽 가운데는 들어온 팀원이 앉는 카펫(MEMBER_CIRCLE), 공용 테이블 자리는 DB 카펫이 됨
// 가구를 옮기면 여기 자리·지점도 같이 고친다

export const FLOOR_HALF: [number, number] = [11.7, 8.3]; // 바닥 [가로, 세로]의 절반

const SEAT_RADIUS = 1.75; // 카펫 가운데에서 앉는 자리까지
const STAND_RADIUS = 1.1; // 일어선 자리 (방석과 가운데 탁자 사이)
const GAP_RADIUS = 1.5; // 방석 사이 틈으로 들어서는 곳
const EXIT_RADIUS = 2.45; // 틈을 똑바로 빠져나온 곳 (여기서 통로로 꺾음)

// 분야 카펫: 가운데 자리와 앉는 방향(도, 0 = +z 쪽에서 가운데를 봄). workshop-stacks.ts STACK_GROUPS와 같은 순서, 같은 인원
// gaps = 방석 사이로 드나드는 방향. 자리마다 양옆 틈으로 나간다
export const CIRCLES = [
  { x: -6.4, z: -3.1, seats: [45, 105, 165, 225, 285, 345], gaps: [15, 75, 135, 195, 255, 315] }, // 프론트·앱
  { x: 0, z: -3.1, seats: [135, 225, 315], gaps: [90, 180, 270, 0] }, // 백엔드
  { x: 6.4, z: -3.1, seats: [180, 270], gaps: [135, 225, 315] }, // DB
  { x: -6.4, z: 3.1, seats: [54, 126, 198, 270, 342], gaps: [18, 90, 162, 234, 306] }, // 데이터·AI
  { x: 6.4, z: 3.1, seats: [180, 270], gaps: [135, 225, 315] }, // 클라우드
];
// 들어온 팀원이 앉는 카펫 (lounge-members.ts의 순서대로 앉음)
export const MEMBER_CIRCLE = { x: 0, z: 3.1, seats: [54, 126, 198, 270, 342] };

const nodes: Record<string, [number, number]> = {};
const links: [string, string][] = [];
const errands: Record<string, Errand> = {};
export const LOUNGE_SEATS: Spot[] = [];

// 통로: 가로 세 줄(뒤·가운데·앞)과 세로 네 줄
const COLUMNS = [-9.5, -6.4, -3.2, 0, 3.2, 6.4, 9.5];
const ROWS = [-6, 0, 6];
const lane = (x: number, z: number) => `lane ${x} ${z}`;
for (const z of ROWS) {
  COLUMNS.forEach((x, index) => {
    nodes[lane(x, z)] = [x, z];
    if (index > 0) links.push([lane(COLUMNS[index - 1], z), lane(x, z)]);
  });
}
for (const x of [-9.5, -3.2, 3.2, 9.5]) {
  for (const [back, z, front] of [[-6, -3.1, 0], [0, 3.1, 6]]) {
    nodes[lane(x, z)] = [x, z];
    links.push([lane(x, back), lane(x, z)], [lane(x, z), lane(x, front)]);
  }
}
const LANES = Object.keys(nodes);

function around([x, z]: [number, number], degrees: number, radius: number): [number, number] {
  const angle = (degrees * Math.PI) / 180;
  return [x + Math.sin(angle) * radius, z + Math.cos(angle) * radius];
}

function nearestLane([x, z]: [number, number]) {
  const distance = (name: string) => Math.hypot(nodes[name][0] - x, nodes[name][1] - z);
  return LANES.reduce((best, name) => (distance(name) < distance(best) ? name : best));
}

CIRCLES.forEach(({ x, z, seats, gaps }, group) => {
  const center: [number, number] = [x, z];
  for (const degrees of gaps) {
    const gap = `gap ${group} ${degrees}`;
    const exit = `exit ${group} ${degrees}`;
    nodes[gap] = around(center, degrees, GAP_RADIUS);
    nodes[exit] = around(center, degrees, EXIT_RADIUS);
    links.push([gap, exit], [exit, nearestLane(nodes[exit])]);
  }
  for (const degrees of seats) {
    const seat = `seat${LOUNGE_SEATS.length}`;
    const [seatX, seatZ] = around(center, degrees, SEAT_RADIUS);
    LOUNGE_SEATS.push({ x: seatX, z: seatZ, heading: headingTo([seatX, seatZ], center), group });
    nodes[seat] = around(center, degrees, STAND_RADIUS);
    for (const gap of gaps) {
      const turn = Math.abs(((degrees - gap + 540) % 360) - 180);
      if (turn <= 45) links.push([seat, `gap ${group} ${gap}`]);
    }
  }
});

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

// 자리에서는 같은 카펫 사람들과 얘기하거나 쉰다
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
  seats: LOUNGE_SEATS,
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
