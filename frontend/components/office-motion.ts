import type { AgentStatus } from "@/components/agent-office-sample";

// [추가 12/22] 3D 사무실 캐릭터의 움직임 계산 (화면을 모르는 순수 계산. 그리는 일은 components/office-3d.tsx)
// 캐릭터마다 "할 일 줄"(steps)을 갖고 하나씩 한다: 책상에서 할 동작 몇 가지 → 일어나기 → 걷기 → 볼일 → 걸어서 돌아오기 → 앉기
//   길: 방마다 정해 둔 지점(NODES)과 연결(LINKS)로만 걷는다. 가구와 떨어진 곳에만 두어서 책상·벽에 부딪히지 않는다
//   부딪힘 막기: 출발하기 전에 지나갈 지점을 모두 맡고(taken), 지나가면 바로 놓는다. 하나라도 남이 맡고 있으면 돌아가거나 다음에 간다
//     볼일 자리는 모두 막다른 지점이라, 서 있는 캐릭터가 남의 길을 막지 않는다 (서로 기다리다 멈추는 일이 없음)
//   자연스러운 전환: 동작이 바뀌는 순간의 자세에서 새 동작의 자세로 MIX_SECONDS 동안 섞는다
//   캐릭터마다 다르게: HABITS(속도·좋아하는 동작과 볼일) + 이름·방으로 만든 난수
// [수정 12/22] 자리·길·볼일·자리에서 하는 동작을 방 지도(RoomMap)로 묶어 받는다. 관리자 사무실은 OFFICE_MAP, 일반 사용자 라운지는 components/lounge-map.ts

// 방 가운데가 0, 0 · heading = y축 회전 (0이면 +z를 봄) · group = 같이 앉은 무리 (있으면 손짓·대화는 그 무리끼리만)
export type Spot = { x: number; z: number; heading: number; group?: number };

// 1·2·3번 에이전트 자리: 화면에서 왼쪽·가운데 앞·오른쪽
export const SEATS: Spot[] = [
  { x: -2.1, z: 1.6, heading: Math.PI / 2 },
  { x: 1.0, z: 1.0, heading: 0 },
  { x: 1.3, z: -2.4, heading: Math.PI / 2 },
];

export const VIEW_HEADING = Math.PI / 4; // 카메라(관리자)가 있는 쪽

type NodeId =
  | "seat0" | "seat1" | "seat2" // 의자 앞에 선 자리
  | "out0" | "lane" | "out2" // 각 자리에서 나오는 곳
  | "hub" | "left" | "back" | "backRight" | "right" | "rightMid" | "rightFront" | "front" | "frontLeft" // 통로
  | "board" | "tableRight" | "tableLeft" | "sofa" | "plant" | "greet" | "visit0" | "visit1" | "visit2"; // 볼일 자리 (막다른 지점)

const NODES = {
  seat0: [-2.15, 1.6],
  seat1: [1.0, 0.95],
  seat2: [1.25, -2.4],
  out0: [-2.15, 0.1],
  lane: [-0.42, 0.9],
  out2: [1.25, -0.5],
  hub: [-0.4, -0.45],
  left: [-3.9, -0.1],
  back: [-0.4, -2.7],
  backRight: [0.6, -3.75],
  right: [3.3, -0.45],
  rightMid: [3.3, 1.3],
  rightFront: [3.3, 3.9],
  front: [-0.42, 4.0],
  frontLeft: [-2.7, 4.0],
  board: [-1.3, -3.7],
  tableRight: [-1.27, -1.35],
  tableLeft: [-3.55, -1.6],
  sofa: [-3.2, 3.2],
  plant: [3.45, -3.6],
  greet: [1.3, 3.05],
  visit0: [-1.75, 2.95],
  visit1: [2.35, 1.35],
  visit2: [1.75, -3.75],
} satisfies Record<NodeId, [number, number]>;

const LINKS: [NodeId, NodeId][] = [
  ["seat0", "out0"], ["seat1", "lane"], ["seat2", "out2"],
  ["hub", "out0"], ["out0", "left"], ["hub", "lane"], ["lane", "front"], ["hub", "out2"], ["out2", "right"], ["hub", "back"],
  ["back", "backRight"], ["right", "rightMid"], ["rightMid", "rightFront"], ["rightFront", "front"], ["front", "frontLeft"],
  ["back", "board"], ["hub", "tableRight"], ["left", "tableLeft"], ["frontLeft", "sofa"], ["right", "plant"], ["front", "greet"],
  ["front", "visit0"], ["rightMid", "visit1"], ["backRight", "visit2"],
];

export type Action =
  | "type" | "read" | "tap" | "wave" | "shift" | "look" | "stretch" | "beckon" | "chat" // 책상에서
  | "draw" | "sort" | "care" | "rest" | "stand" // 볼일 자리에서
  | "walk";

type ErrandId = "board" | "tableRight" | "tableLeft" | "sofa" | "plant" | "greet" | "visit0" | "visit1" | "visit2";
export type Errand = { heading: number; action: Action; seconds: [number, number]; sitAt?: [number, number]; host?: number };

// 볼일: 화이트보드에 쓰기 · 회의 테이블에서 자료 고르기 · 소파에서 쉬기 · 화분 살피기 · 앞으로 나와 관리자에게 손 흔들기 · 동료 자리에 가서 얘기하기
const ERRANDS: Record<ErrandId, Errand> = {
  board: { heading: Math.PI, action: "draw", seconds: [3, 5] },
  tableRight: { heading: headingTo(NODES.tableRight, [-2.4, -1.6]), action: "sort", seconds: [2.5, 4] },
  tableLeft: { heading: headingTo(NODES.tableLeft, [-2.4, -1.6]), action: "sort", seconds: [2.5, 4] },
  sofa: { heading: Math.PI / 2, action: "rest", seconds: [4, 6], sitAt: [-3.92, 3.2] },
  plant: { heading: headingTo(NODES.plant, [4.1, -4.1]), action: "care", seconds: [2.5, 4] },
  greet: { heading: VIEW_HEADING, action: "wave", seconds: [2.4, 3.2] },
  visit0: { heading: headingTo(NODES.visit0, [SEATS[0].x, SEATS[0].z]), action: "chat", seconds: [3.5, 5.5], host: 0 },
  visit1: { heading: headingTo(NODES.visit1, [SEATS[1].x, SEATS[1].z]), action: "chat", seconds: [3.5, 5.5], host: 1 },
  visit2: { heading: headingTo(NODES.visit2, [SEATS[2].x, SEATS[2].z]), action: "chat", seconds: [3.5, 5.5], host: 2 },
};

// 상태 하나일 때 자리에서 하는 동작(choices)과 자리를 뜨기 전에 하는 동작 수(turns) · first = 처음 자세 · expecting = 찾아오는 동료를 기다릴 때
export type Idle = {
  choices: { action: Action; weight: number; seconds: [number, number] }[];
  turns: [number, number];
  first: Action;
  expecting: Action;
};

// 상태별로 책상에서 하는 동작 (작업 중이 책상에 조금 더 오래 있음)
const DESK: Record<AgentStatus, Idle> = {
  working: {
    choices: [
      { action: "type", weight: 5, seconds: [3, 5] },
      { action: "read", weight: 3, seconds: [2, 3.5] },
      { action: "stretch", weight: 1, seconds: [2.2, 2.8] },
      { action: "beckon", weight: 2, seconds: [1.8, 2.4] },
    ],
    turns: [4, 6],
    first: "type",
    expecting: "type",
  },
  waiting: {
    choices: [
      { action: "wave", weight: 3, seconds: [2.2, 3] },
      { action: "tap", weight: 3, seconds: [2, 3.5] },
      { action: "shift", weight: 3, seconds: [2.5, 4] },
      { action: "read", weight: 1, seconds: [2, 3] },
      { action: "beckon", weight: 2, seconds: [1.8, 2.4] },
    ],
    turns: [2, 4],
    first: "wave",
    expecting: "read",
  },
  ready: {
    choices: [
      { action: "look", weight: 3, seconds: [2.5, 4] },
      { action: "read", weight: 2, seconds: [2, 3] },
      { action: "shift", weight: 2, seconds: [2.5, 3.5] },
      { action: "stretch", weight: 2, seconds: [2.2, 2.8] },
      { action: "beckon", weight: 3, seconds: [1.8, 2.4] },
    ],
    turns: [2, 3],
    first: "look",
    expecting: "read",
  },
};

// 방 지도: 캐릭터가 앉는 자리, 걷는 지점과 연결, 볼일(이름 = 지점 이름), 자리에서 하는 동작
// n번 자리에는 의자 앞에 선 지점 `seat${n}`이 있어야 한다
export type RoomMap = {
  seats: Spot[];
  nodes: Record<string, [number, number]>;
  links: [string, string][];
  errands: Record<string, Errand>;
  idle: Record<AgentStatus, Idle>;
};
const OFFICE_MAP: RoomMap = { seats: SEATS, nodes: NODES, links: LINKS, errands: ERRANDS, idle: DESK };

// 캐릭터별 버릇: tempo 동작 길이 배율 · speed 걷는 빠르기(1초에 가는 거리) · likes 더 자주 하는 동작과 볼일
type Habit = { tempo: number; speed: number; likes: string[] };
const HABITS: Record<string, Habit> = {
  Ara: { tempo: 0.9, speed: 1.35, likes: ["beckon", "visit0", "visit1", "visit2", "greet"] }, // 동료를 자주 챙김
  Miro: { tempo: 1.1, speed: 1.1, likes: ["wave", "shift", "greet", "sofa"] }, // 차분히 기다리며 관리자를 봄
  Remi: { tempo: 1.0, speed: 1.2, likes: ["read", "board", "tableRight"] }, // 화면과 화이트보드를 오감
  Juno: { tempo: 0.85, speed: 1.4, likes: ["stretch", "board", "tableLeft"] }, // 활발함
  Theo: { tempo: 1.15, speed: 1.15, likes: ["tap", "plant", "tableRight", "visit1"] }, // 방을 한 바퀴 살핌
  Kai: { tempo: 0.95, speed: 1.45, likes: ["type", "sofa", "visit2"] }, // 몰아서 치고 쉼
  Nova: { tempo: 1.05, speed: 1.25, likes: ["read", "visit0", "visit1", "plant"] }, // 동료 화면을 확인함
  Lumi: { tempo: 1.2, speed: 1.05, likes: ["look", "board", "plant", "sofa"] }, // 느긋함
};
const LIKE_WEIGHT = 3;

// 자세 (단위: 라디안, eyeX만 거리). 팔은 어깨에서 x축(앞으로 들기, 음수)과 z축(옆으로 들기, 오른팔 +·왼팔 -)으로 돌린다
export type Pose = {
  bodyPitch: number;
  bodyYaw: number;
  bodyRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  eyeX: number;
  leftX: number;
  leftZ: number;
  rightX: number;
  rightZ: number;
};
const SEATED: Pose = { bodyPitch: 0, bodyYaw: 0, bodyRoll: 0, headPitch: 0, headYaw: 0, headRoll: 0, eyeX: 0, leftX: -0.5, leftZ: 0, rightX: -0.5, rightZ: 0 };
const STANDING: Pose = { ...SEATED, leftX: 0, leftZ: -0.12, rightX: 0, rightZ: 0.12 };
const POSE_KEYS = Object.keys(SEATED) as (keyof Pose)[];

type Step =
  | { kind: "act"; action: Action; seconds: number; toward?: number } // toward = 바라볼 동료 번호, 없으면 관리자
  | { kind: "rise" }
  | { kind: "sit"; at: [number, number] } // 의자 또는 소파
  | { kind: "walk"; path: string[] }
  | { kind: "turn"; heading: number }
  | { kind: "arrive"; host: number } // 동료 자리에 도착했다고 알림
  | { kind: "leave" }; // 볼일이 끝나 다음 갈 곳을 정함 (다른 볼일 또는 자기 자리)

export type Actor = {
  index: number;
  status: AgentStatus;
  habit: Habit;
  random: () => number;
  x: number;
  z: number;
  heading: number;
  sit: number; // 1 앉음 ~ 0 섬
  sitAt: [number, number]; // 지금 앉는 자리 (의자 또는 소파)
  chairOut: number; // 자기 의자를 뒤로 뺀 정도 0~1
  atHome: boolean; // 자기 책상에 있음
  node: string;
  speed: number;
  stride: number; // 걸음 위상 (간 거리에 맞춰 늘어남)
  gait: number; // 0 가만히 ~ 1 걷는 중
  action: Action;
  actionTime: number;
  toward: number | undefined;
  lookYaw: number; // 바라볼 대상 쪽으로 몸과 고개를 돌릴 각도
  pose: Pose;
  from: Pose;
  mix: number;
  steps: Step[];
  stepTime: number;
  waypoint: number;
  deskTurns: number; // 자리를 뜨기 전에 남은 책상 동작 수
  guest: number | null; // 찾아오는(와 있는) 동료
  guestHere: boolean;
  callFrom: number | null; // 손짓한 동료 (다음 동작으로 답함)
};

export type RoomMotion = { map: RoomMap; actors: Actor[]; taken: Map<string, number> };

const MIX_SECONDS = 0.7;
const SIT_SECONDS = 0.75;
const TURN_SPEED = 6; // 1초에 도는 각도
const CORNER = 0.3; // 이만큼 가까워지면 다음 지점으로 (모퉁이를 둥글게)
const STILL_TIME = 1; // 처음 자세의 시각(초). 움직임 줄이기에서는 이 자세로 멈춰 있음 (승인 대기는 손을 든 순간)

export function headingTo([fromX, fromZ]: [number, number], [toX, toZ]: [number, number]) {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

function angleBetween(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from)); // -π ~ π
}

function smooth(value: number) {
  return value * value * (3 - 2 * value);
}

// 이름으로 정해지는 난수 (새로고침해도 캐릭터마다 버릇이 같음)
function seededRandom(text: string) {
  let seed = 2166136261;
  for (const char of text) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function between(actor: Actor, [min, max]: [number, number]) {
  return (min + (max - min) * actor.random()) * actor.habit.tempo;
}

function pickWeighted<T>(actor: Actor, items: T[], weightOf: (item: T) => number): T {
  let left = actor.random() * items.reduce((sum, item) => sum + weightOf(item), 0);
  for (const item of items) {
    left -= weightOf(item);
    if (left <= 0) return item;
  }
  return items[items.length - 1];
}

export function createRoomMotion(roomId: string, agents: { name: string; status: AgentStatus }[], map: RoomMap = OFFICE_MAP): RoomMotion {
  const actors = agents.slice(0, map.seats.length).map(({ name, status }, index): Actor => {
    const seat = map.seats[index];
    const random = seededRandom(`${roomId}/${name}`);
    const actor: Actor = {
      index,
      status,
      habit: HABITS[name] ?? { tempo: 0.85 + random() * 0.35, speed: 1.05 + random() * 0.4, likes: [] }, // 버릇을 정해 두지 않은 캐릭터는 속도만 조금씩 다르게
      random,
      x: seat.x,
      z: seat.z,
      heading: seat.heading,
      sit: 1,
      sitAt: [seat.x, seat.z],
      chairOut: 0,
      atHome: true,
      node: `seat${index}`,
      speed: 0,
      stride: 0,
      gait: 0,
      action: map.idle[status].first,
      actionTime: STILL_TIME,
      toward: undefined,
      lookYaw: angleBetween(seat.heading, VIEW_HEADING),
      pose: SEATED,
      from: SEATED,
      mix: 1,
      steps: [],
      stepTime: 0,
      waypoint: 0,
      deskTurns: 0,
      guest: null,
      guestHere: false,
      callFrom: null,
    };
    actor.steps = [{ kind: "act", action: actor.action, seconds: 0.8 + actor.random() * 5 }]; // 캐릭터마다 다른 때에 움직이기 시작
    actor.pose = poseOf(actor);
    return actor;
  });
  return { map, actors, taken: new Map() };
}

// 한 장면만큼 움직인다. statuses는 지금 화면에 보이는 상태 (바뀌면 하던 동작을 곧 끝내고 새 상태에 맞는 동작을 고름)
export function stepRoom(room: RoomMotion, statuses: AgentStatus[], delta: number) {
  const seconds = Math.min(delta, 0.1); // 다른 탭에 있다 오면 한 번에 크게 뛰지 않게
  if (seconds <= 0) return; // 브라우저 시계가 거칠어 시간이 0으로 들어오면 건너뜀 (0으로 나누지 않게)
  for (const actor of room.actors) {
    if (actor.status !== statuses[actor.index]) {
      actor.status = statuses[actor.index];
      const step = actor.steps[0];
      if (actor.atHome && !actor.guestHere && step?.kind === "act") step.seconds = Math.min(step.seconds, actor.stepTime + 0.2);
    }
    if (actor.steps.length === 0) planDesk(room, actor);
    advance(room, actor, actor.steps[0], seconds);
    updatePose(room, actor, seconds);
  }
}

function setAction(actor: Actor, action: Action, toward?: number) {
  if (actor.action !== action) {
    actor.from = { ...actor.pose };
    actor.mix = 0;
    actor.action = action;
    actor.actionTime = 0;
  }
  actor.toward = toward;
}

function finishStep(actor: Actor) {
  actor.steps.shift();
  actor.stepTime = 0;
  actor.waypoint = 0;
}

function advance(room: RoomMotion, actor: Actor, step: Step, seconds: number) {
  actor.stepTime += seconds;
  let speed = 0;
  let turning = 0;

  if (step.kind === "act") {
    setAction(actor, step.action, step.toward);
    if (actor.stepTime >= step.seconds) finishStep(actor);
  } else if (step.kind === "rise" || step.kind === "sit") {
    setAction(actor, step.kind === "rise" || !actor.atHome ? "stand" : "look");
    if (step.kind === "sit") actor.sitAt = step.at;
    const goal = step.kind === "sit" ? 1 : 0;
    actor.sit = clamp(actor.sit + (goal ? 1 : -1) * (seconds / SIT_SECONDS), 0, 1);
    if (actor.atHome) actor.chairOut = 1 - smooth(actor.sit);
    const [standX, standZ] = room.map.nodes[actor.node];
    actor.x = mixNumber(standX, actor.sitAt[0], smooth(actor.sit));
    actor.z = mixNumber(standZ, actor.sitAt[1], smooth(actor.sit));
    if (actor.sit === goal) finishStep(actor);
  } else if (step.kind === "walk") {
    setAction(actor, "walk");
    actor.atHome = false;
    [speed, turning] = walkAlong(room, actor, step.path, seconds);
  } else if (step.kind === "turn") {
    setAction(actor, "stand");
    turning = turnTo(actor, step.heading, seconds);
    if (Math.abs(angleBetween(actor.heading, step.heading)) < 0.02) finishStep(actor);
  } else if (step.kind === "arrive") {
    const host = room.actors[step.host];
    host.guestHere = true;
    if (host.steps[0]?.kind === "act") host.steps[0].seconds = Math.min(host.steps[0].seconds, host.stepTime + 0.2); // 하던 일을 멈추고 맞이함
    finishStep(actor);
  } else {
    leaveSpot(room, actor);
  }

  actor.speed = speed;
  actor.stride += speed * seconds * 5.4 + turning * 0.8; // 다리 길이에 맞춘 보폭. 제자리에서 돌 때도 발을 옮김
  const gait = clamp(speed / 1.1 + (turning / seconds) * 0.06, 0, 1);
  actor.gait += (gait - actor.gait) * (1 - Math.exp(-seconds * 10));
}

function turnTo(actor: Actor, heading: number, seconds: number) {
  const left = angleBetween(actor.heading, heading);
  const turn = Math.sign(left) * Math.min(Math.abs(left), TURN_SPEED * seconds, Math.abs(left) * 9 * seconds + 0.004);
  actor.heading += turn;
  return Math.abs(turn);
}

// 맡아 둔 길을 따라 걷는다. 몸이 갈 방향을 볼수록 빨라지고, 끝에서는 천천히 멈춘다
function walkAlong(room: RoomMotion, actor: Actor, path: string[], seconds: number): [number, number] {
  const last = path.length - 1;
  const [goalX, goalZ] = room.map.nodes[path[actor.waypoint]];
  const distance = Math.hypot(goalX - actor.x, goalZ - actor.z);

  // 마지막 지점으로 들어가는 모퉁이는 좁게 돎 (책상 옆 좁은 길에서 몸이 책상에 닿지 않게)
  if (distance < (actor.waypoint < last - 1 ? CORNER : actor.waypoint < last ? CORNER / 3 : 0.01)) {
    actor.node = path[actor.waypoint];
    if (actor.waypoint > 0) release(room, actor, path[actor.waypoint - 1]);
    if (actor.waypoint === last) {
      actor.atHome = actor.node === `seat${actor.index}`;
      finishStep(actor);
    } else actor.waypoint += 1;
    return [actor.speed, 0];
  }

  const heading = headingTo([actor.x, actor.z], [goalX, goalZ]);
  const turning = distance > 0.05 ? turnTo(actor, heading, seconds) : 0;
  const facing = Math.max(0, Math.cos(angleBetween(actor.heading, heading)));
  const wanted = actor.habit.speed * facing * facing * (actor.waypoint === last ? Math.min(1, distance * 2.5 + 0.15) : 1);
  const speed = actor.speed + (wanted - actor.speed) * (1 - Math.exp(-seconds * 8));
  const move = Math.min(speed * seconds, distance);
  actor.x += ((goalX - actor.x) / distance) * move;
  actor.z += ((goalZ - actor.z) / distance) * move;
  return [speed, turning];
}

function release(room: RoomMotion, actor: Actor, node: string) {
  if (room.taken.get(node) === actor.index) room.taken.delete(node);
}

// 남이 맡지 않은 지점만 지나는 가장 짧은 길. 찾으면 지나갈 지점을 모두 맡는다
function takePath(room: RoomMotion, actor: Actor, goal: string): string[] | null {
  const { nodes, links } = room.map;
  const free = (node: string) => (room.taken.get(node) ?? actor.index) === actor.index;
  const best = new Map<string, { cost: number; path: string[] }>([[actor.node, { cost: 0, path: [] }]]);
  const open: string[] = [actor.node];
  while (open.length > 0) {
    open.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost);
    const node = open.shift()!;
    const { cost, path } = best.get(node)!;
    if (node === goal) {
      for (const taken of path) room.taken.set(taken, actor.index);
      return path;
    }
    for (const [a, b] of links) {
      const next = a === node ? b : b === node ? a : null;
      if (!next || !free(next) || (next.startsWith("seat") && next !== goal)) continue; // 남의 자리 앞은 지름길로 쓰지 않음
      const nextCost = cost + Math.hypot(nodes[next][0] - nodes[node][0], nodes[next][1] - nodes[node][1]);
      if (nextCost >= (best.get(next)?.cost ?? Infinity)) continue;
      best.set(next, { cost: nextCost, path: [...path, next] });
      if (!open.includes(next)) open.push(next);
    }
  }
  return null;
}

// 지금 갈 수 있는 볼일 하나를 골라 길을 맡고 할 일 줄에 넣는다. 갈 곳이 없으면 false
function planErrand(room: RoomMotion, actor: Actor): boolean {
  const { errands } = room.map;
  const ids = Object.keys(errands).filter((id) => {
    const { host } = errands[id];
    if (id === actor.node || room.taken.has(id)) return false;
    if (host === undefined) return true;
    const other = room.actors[host];
    return other && host !== actor.index && other.atHome && other.sit === 1 && other.guest === null && other.steps[0]?.kind !== "rise";
  });
  while (ids.length > 0) {
    const id = pickWeighted(actor, ids, (item) => (actor.habit.likes.includes(item) ? LIKE_WEIGHT : 1) * (errands[item].host === undefined ? 1 : 1.5)); // 동료 찾아가기는 조금 더 자주
    const path = takePath(room, actor, id);
    if (!path) {
      ids.splice(ids.indexOf(id), 1);
      continue;
    }
    const { heading, action, seconds, sitAt, host } = errands[id];
    if (actor.sit > 0) actor.steps.push({ kind: "rise" });
    actor.steps.push({ kind: "walk", path }, { kind: "turn", heading });
    if (sitAt) actor.steps.push({ kind: "sit", at: sitAt });
    if (host !== undefined) {
      room.actors[host].guest = actor.index;
      actor.steps.push({ kind: "arrive", host });
    }
    actor.steps.push({ kind: "act", action, seconds: between(actor, seconds), toward: host });
    if (sitAt) actor.steps.push({ kind: "rise" });
    actor.steps.push({ kind: "leave" });
    return true;
  }
  return false;
}

// 책상에서 다음에 할 일
function planDesk(room: RoomMotion, actor: Actor) {
  if (actor.guest !== null) {
    // 찾아온 동료와 얘기 (오는 중이면 하던 일을 계속)
    if (actor.guestHere) actor.steps.push({ kind: "act", action: "chat", seconds: 0.5, toward: actor.guest });
    else actor.steps.push({ kind: "act", action: room.map.idle[actor.status].expecting, seconds: 1 });
    return;
  }
  if (actor.callFrom !== null) {
    actor.steps.push({ kind: "act", action: "beckon", seconds: between(actor, [1.5, 2]), toward: actor.callFrom }); // 동료 손짓에 답함
    actor.callFrom = null;
    return;
  }
  const { choices, turns } = room.map.idle[actor.status];
  if (actor.deskTurns <= 0 && planErrand(room, actor)) {
    actor.deskTurns = Math.round(turns[0] + (turns[1] - turns[0]) * actor.random());
    return;
  }
  actor.deskTurns -= 1;
  const choice = pickWeighted(
    actor,
    choices.filter((item) => item.action !== actor.action), // 같은 동작을 이어서 하지 않음
    (item) => item.weight * (actor.habit.likes.includes(item.action) ? LIKE_WEIGHT : 1),
  );
  const groupOf = (one: Actor) => room.map.seats[one.index].group;
  const others = room.actors.filter((other) => other !== actor && groupOf(other) === groupOf(actor));
  const colleague = (choice.action === "beckon" || choice.action === "chat") && others.length > 0 ? others[Math.floor(actor.random() * others.length)] : undefined;
  if (colleague?.atHome && colleague.guest === null) colleague.callFrom = actor.index;
  actor.steps.push({ kind: "act", action: choice.action, seconds: between(actor, choice.seconds), toward: colleague?.index });
}

// 볼일이 끝난 자리에서: 가끔은 다른 볼일로 이어 가고, 보통은 자기 자리로 돌아감. 길이 막혔으면 서서 잠깐 기다렸다가 다시 봄
function leaveSpot(room: RoomMotion, actor: Actor) {
  const from = actor.node;
  for (const other of room.actors) {
    if (other.guest === actor.index) {
      other.guest = null;
      other.guestHere = false;
    }
  }
  finishStep(actor);
  if (actor.random() < 0.35 && planErrand(room, actor)) {
    release(room, actor, from);
    return;
  }
  const path = takePath(room, actor, `seat${actor.index}`);
  if (!path) {
    actor.steps.push({ kind: "act", action: "stand", seconds: 0.8 }, { kind: "leave" });
    return;
  }
  release(room, actor, from);
  const seat = room.map.seats[actor.index];
  actor.steps.push({ kind: "walk", path }, { kind: "turn", heading: seat.heading }, { kind: "sit", at: [seat.x, seat.z] });
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function mixNumber(from: number, to: number, amount: number) {
  return from + (to - from) * amount;
}

function updatePose(room: RoomMotion, actor: Actor, seconds: number) {
  actor.actionTime += seconds;
  const target = actor.toward === undefined ? undefined : room.actors[actor.toward];
  const wanted = target ? headingTo([actor.x, actor.z], [target.x, target.z]) : VIEW_HEADING;
  const yaw = clamp(angleBetween(actor.heading, wanted), -1.5, 1.5);
  actor.lookYaw += clamp((yaw - actor.lookYaw) * (1 - Math.exp(-seconds * 6)), -3 * seconds, 3 * seconds); // 동료가 등 뒤로 지나가도 고개가 홱 돌지 않게

  const goal = poseOf(actor);
  actor.mix = Math.min(1, actor.mix + seconds / MIX_SECONDS);
  if (actor.mix < 1) {
    const amount = smooth(actor.mix);
    for (const key of POSE_KEYS) goal[key] = mixNumber(actor.from[key], goal[key], amount);
  }
  actor.pose = goal;
}

// 동작별 자세. t = 그 동작을 시작한 뒤 지난 시간(초)
function poseOf({ action, actionTime: t, lookYaw, sit, stride, gait }: Actor): Pose {
  const rest = { ...SEATED };
  for (const key of POSE_KEYS) rest[key] = mixNumber(STANDING[key], SEATED[key], smooth(sit));
  rest.bodyPitch = Math.sin(sit * Math.PI) * 0.3; // 일어나거나 앉는 동안 몸을 앞으로 숙임
  const lookAt = { bodyYaw: lookYaw * 0.3, headYaw: lookYaw * 0.5 }; // 몸과 고개를 나눠 돌림

  switch (action) {
    case "type": {
      // 3초쯤 두드리고 잠깐 멈춰 화면을 봄
      const pause = t % 3.8 > 3.1;
      const strike = pause ? 0.02 : 0.13;
      return {
        ...rest,
        bodyPitch: 0.08 + Math.sin(t * 0.9) * 0.04,
        bodyRoll: Math.sin(t * 0.7) * 0.03,
        headPitch: 0.12 + Math.sin(t * 4) * 0.03,
        headYaw: Math.sin(t * 0.8) * 0.12,
        leftX: -1.15 + Math.sin(t * 16) * strike,
        rightX: -1.15 - Math.sin(t * 16) * strike,
      };
    }
    case "read": // 화면 확인하기: 몸을 숙여 줄을 따라 읽으며, 왼손은 턱에 오른손은 마우스에
      return {
        ...rest,
        bodyPitch: 0.17 + Math.sin(t * 0.8) * 0.03,
        headPitch: 0.02 + Math.sin(t * 0.9) * 0.08,
        headYaw: Math.sin(t * 2) * 0.22,
        eyeX: Math.sin(t * 2 + 0.6) * 0.04,
        leftX: -2.04,
        leftZ: 0.75,
        rightX: -1.15,
        rightZ: 0.12 + Math.sin(t * 2.6) * 0.1,
      };
    case "tap": // 턱을 괴고 손끝으로 책상을 두드리며 기다림
      return {
        ...rest,
        bodyRoll: -0.05 + Math.sin(t * 0.9) * 0.04,
        headPitch: 0.06,
        headYaw: lookYaw * 0.3 + Math.sin(t * 0.8) * 0.15,
        headRoll: 0.12,
        leftX: -2.04,
        leftZ: 0.75,
        rightX: -1.1 - Math.max(0, Math.sin(t * 9)) * 0.14,
      };
    case "wave": // 관리자 쪽을 보며 손 흔들기
      return { ...rest, ...lookAt, headPitch: -0.12, headRoll: Math.sin(t * 3.5) * 0.06, rightX: 0.2, rightZ: 2.5 + Math.sin(t * 7) * 0.25 };
    case "beckon": // 동료를 보며 이리 오라고 손짓
      return { ...rest, ...lookAt, headPitch: -0.05 + Math.sin(t * 6) * 0.05, rightX: -1.9 + Math.sin(t * 6) * 0.35, rightZ: 0.35 };
    case "chat": {
      // 얘기하기: 고개를 끄덕이며 두 손을 번갈아 씀
      const talk = Math.sin(t * 1.6);
      return {
        ...rest,
        ...lookAt,
        bodyRoll: Math.sin(t * 1.1) * 0.05,
        headPitch: Math.sin(t * 4) * 0.08,
        leftX: -0.8 - Math.max(0, talk) * 0.7 + Math.sin(t * 5) * 0.08,
        leftZ: -0.2,
        rightX: -0.8 - Math.max(0, -talk) * 0.7 + Math.sin(t * 5 + 1) * 0.08,
        rightZ: 0.2,
      };
    }
    case "shift": {
      // 기다리며 자세 바꾸기: 팔짱을 끼고 좌우로 몸을 옮김
      const sway = Math.sin(t * 1.8);
      return { ...rest, bodyRoll: sway * 0.09, bodyYaw: sway * 0.12, headRoll: -sway * 0.08, headYaw: lookYaw * 0.35, leftX: -1.4, leftZ: 0.85, rightX: -1.4, rightZ: -0.85 };
    }
    case "stretch": // 두 팔을 위로 뻗어 기지개
      return { ...rest, bodyPitch: -0.12, bodyRoll: Math.sin(t * 2) * 0.1, headPitch: -0.25, leftX: 0.1, leftZ: -2.7 + Math.sin(t * 2.4) * 0.12, rightX: 0.1, rightZ: 2.7 + Math.sin(t * 2.4) * 0.12 };
    case "draw": // 화이트보드에 쓰기
      return {
        ...rest,
        bodyRoll: Math.sin(t * 1.3) * 0.05,
        headPitch: -0.12,
        headYaw: Math.sin(t * 1.3) * 0.2,
        rightX: -2.2 + Math.sin(t * 5) * 0.12,
        rightZ: Math.sin(t * 1.3) * 0.4,
      };
    case "sort": // 테이블 위 자료 고르기
      return { ...rest, bodyPitch: 0.16, headPitch: 0.3, headYaw: Math.sin(t * 1.4) * 0.3, leftX: -1.05 + Math.sin(t * 2.8) * 0.2, leftZ: 0.15, rightX: -1.05 - Math.sin(t * 2.8) * 0.2, rightZ: -0.15 };
    case "care": // 화분 살피기
      return { ...rest, bodyPitch: 0.14, headPitch: 0.1, headRoll: Math.sin(t * 1.5) * 0.12, rightX: -1.45 + Math.sin(t * 2.2) * 0.22, rightZ: -0.1 };
    case "rest": // 소파에 기대 쉬기
      return { ...rest, bodyPitch: -0.12, headPitch: -0.05, headYaw: Math.sin(t * 0.8) * 0.4, headRoll: Math.sin(t * 0.6) * 0.1, leftX: -0.35, leftZ: -0.5, rightX: -0.6 + Math.sin(t * 1.4) * 0.1 };
    case "walk": {
      const swing = Math.sin(stride) * 0.6 * gait;
      return { ...rest, bodyPitch: 0.06 * gait, bodyRoll: Math.sin(stride) * 0.04 * gait, headPitch: -0.02, leftX: swing, leftZ: -0.12, rightX: -swing, rightZ: 0.12 };
    }
    case "look": {
      // 눈이 먼저 가고 고개가 따라가는 시선 이동
      const gaze = Math.sin(t * 1.1);
      return { ...rest, bodyYaw: gaze * 0.12, headPitch: Math.sin(t * 0.7) * 0.06, headYaw: gaze * 0.55, eyeX: Math.sin(t * 1.1 + 0.6) * 0.045 };
    }
    case "stand":
      return { ...rest, bodyRoll: Math.sin(t * 1.6) * 0.04, headYaw: Math.sin(t * 1.2) * 0.25 };
  }
}

const THIGH_SITTING = -Math.PI / 2; // 앉으면 허벅지는 앞으로, 정강이는 아래로

// 다리: 앉은 모양과 걷는 모양을 섞는다. side = 0 왼쪽, 1 오른쪽 (팔과 반대로 흔들림)
export function legAngles(actor: Actor, side: 0 | 1): { hip: number; knee: number } {
  const phase = actor.stride + side * Math.PI;
  const sitting = smooth(actor.sit);
  return {
    hip: mixNumber(-Math.sin(phase) * 0.5 * actor.gait, THIGH_SITTING, sitting),
    knee: mixNumber(Math.max(0, Math.cos(phase)) * 0.9 * actor.gait, -THIGH_SITTING, sitting),
  };
}

// 0 앉음 ~ 1 섬 (몸 높이·이름표 높이에 씀)
export function standing(actor: Actor) {
  return 1 - smooth(actor.sit);
}
