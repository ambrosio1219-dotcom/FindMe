"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree, type RootState } from "@react-three/fiber";
import { RoundedBox, useCursor } from "@react-three/drei";
import { Matrix4, Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";

import type { Agent, Room as Team } from "@/components/agent-office-sample";
import { SEATS, VIEW_HEADING, createRoomMotion, legAngles, standing, stepRoom, type Actor, type Idle, type RoomMap, type RoomMotion } from "@/components/office-motion";

// [추가 12/21] 관리자 사무실 3D 장면 (components/agent-office.tsx가 next/dynamic으로 브라우저에서만 불러옴)
// 캐릭터·가구는 모델 파일 없이 둥근 도형을 조합해 코드로 만들고, 상태별 동작도 코드로 움직인다
//   [수정 12/22] 캐릭터가 자리에서 일어나 방 안을 걸어 다닌다. 무엇을 언제 할지·어디로 걸을지·자세 각도는 components/office-motion.ts가 계산하고,
//     여기서는 그 값을 도형에 옮기기만 한다 (OfficeUnit이 매 장면 stepRoom을 부르고, Worker·Chair·Desk·이름표가 Actor 값을 읽음)
//     상태 표시: 작업 중(working)이면 책상에서 일할 때 파란 점 세 개(WorkMark) · 승인 대기(waiting)면 느낌표(AlertMark)가 캐릭터를 따라다님
//   모두 숨쉬듯 들썩이고 가끔 눈을 깜빡인다. 움직임 줄이기에서는 자리에 앉은 상태별 자세로 멈춰 있다 (motionTime)
// 이름표(이름·상태)는 agent-office.tsx가 renderLabel로 넘기고, 여기서는 캐릭터 머리 위 화면 위치로 옮기기만 한다
//   drei Html은 이름표마다 React 루트를 따로 만들어서, 개발 모드(StrictMode)에서 루트가 겹쳐 이름표가 사라져 쓰지 않음
// [추가 12/21] clickActionOf가 동작을 돌려주는 에이전트(페르소나 관리자·메일 관리자)는 캐릭터를 누를 수 있다 (올리면 손가락 커서·살짝 커짐)
// [수정 12/22] 라운지(components/lounge-3d.tsx)도 같은 캐릭터를 써서 Worker·Plant·LabelTracker·fitView 등을 내보낸다
// [수정 12/23] 작업장(components/workshop-3d.tsx)도 같은 의자·책상을 써서 Chair·Desk와 테두리 색을 내보낸다
// [수정 12/21] 5개 팀 사무실을 한 장면(캔버스 하나)에 십자로 놓고, 보기 방식(mode)에 따라 카메라만 옮긴다 (안티그래비티 명세 all-five-teams-3d-spec.md)
//   all(전체 라운지) = 5팀이 다 보이게 줌 + 방마다 팀 배지 하나 · focus(한 팀) = 고른 팀으로 줌 + 그 팀 에이전트 이름표 3개
//   다른 팀 방을 누르면(또는 배지를 누르면) 그 팀으로 옮겨 간다. 페르소나 관리자 캐릭터는 focus로 보는 팀에서만 누를 수 있다

export type SceneMode = "all" | "focus";
export type Vec3 = [number, number, number];
// hairStyle이 없으면 자리 번호로 정하고, headwear는 머리에 씌울 장식 (라운지 캐릭터), hand는 손 색 (작업장 로봇. 없으면 살색), outfit은 가슴 앞에 붙일 소품 (헤드헌터 넥타이)
export type Look = { hair: string; shirt: string; hairStyle?: number; headwear?: ReactNode; hand?: string; outfit?: ReactNode };

// 에이전트 이름별 머리카락·옷 색 (agent-office.tsx AGENT_COLORS와 같은 계열)
const LOOKS: Record<string, Look> = {
  Ara: { hair: "#fb923c", shirt: "#fed7aa" },
  Miro: { hair: "#38bdf8", shirt: "#bae6fd" },
  Remi: { hair: "#f472b6", shirt: "#fbcfe8" },
  Juno: { hair: "#a78bfa", shirt: "#ddd6fe" },
  Theo: { hair: "#34d399", shirt: "#a7f3d0" },
  Kai: { hair: "#60a5fa", shirt: "#bfdbfe" },
  Nova: { hair: "#2dd4bf", shirt: "#99f6e4" },
  Lumi: { hair: "#fb7185", shirt: "#fecdd3" },
  헤드헌터: { hair: "#2c2b3d", shirt: "#425276", hairStyle: 2, outfit: <Tie /> }, // [추가 12/24] 교수님 사무실의 헤드헌터와 같은 색·단발·넥타이
};
const DEFAULT_LOOK: Look = { hair: "#a8a29e", shirt: "#e7e5e4" };
const SKIN = "#ffdcc5";
const PANTS = "#64748b";

export const LABEL_HEIGHT = 2.05; // 이름표 아래쪽 끝을 붙일 높이 (앉은 캐릭터 머리 위). 이름표가 길어지면 위로 늘어나서 머리·느낌표를 가리지 않음
const LABEL_GAP = 4; // 이름표끼리 띄울 간격(px)

// [추가 12/22] 캐릭터 다리 길이. 일어서면 몸이 STAND_RISE만큼 올라간다
const HIP_HEIGHT = 0.55; // 앉았을 때 엉덩이 높이
const THIGH = 0.3;
const SHIN = 0.34;
const FOOT = 0.085; // 다리 굵기(반지름)
export const STAND_RISE = THIGH + SHIN + FOOT - HIP_HEIGHT;
const CHAIR_PULL = 0.42; // 일어날 때 의자를 뒤로 빼는 거리

// [추가 12/21] 팀 사무실 가운데 자리 [x, 0, z]: 바닥 9.5 + 통로 3.5 = 13 간격의 십자(+) 배치
// 카메라가 오른쪽 앞 위에서 비스듬히 보므로 화면에는 위 2개 · 가운데 1개 · 아래 2개로 보인다
const CAMPUS_OFFSETS: Record<string, Vec3> = {
  marketing: [0, 0, 0], // 가운데
  "new-project": [-13, 0, 0], // 화면 왼쪽 위
  "dev-qa": [0, 0, -13], // 화면 오른쪽 위
  "product-design": [0, 0, 13], // 화면 왼쪽 아래
  "ops-admin": [13, 0, 0], // 화면 오른쪽 아래
};
// [추가 12/24] 오케스트레이터 지휘석: 가운데 방 앞, 아래 두 방 사이의 빈자리. 5개 방이 차지하는 화면 범위 안이라 전체 보기의 크기가 줄지 않는다
const STAND_AT: Vec3 = [9.8, 0, 9.8];
const STAND_RADIUS = 1.5;
// 책상 없이 서서 관리자(카메라) 쪽을 보며 지휘한다: 팔짱 끼고 살피기 · 이리 오라고 손짓 · 둘러보기 · 손 흔들기. 볼일이 없어서 걸어 다니지 않는다
const STAND_IDLE: Idle = {
  choices: [
    { action: "shift", weight: 3, seconds: [3, 4.5] },
    { action: "beckon", weight: 3, seconds: [1.8, 2.4] },
    { action: "look", weight: 2, seconds: [2.5, 4] },
    { action: "wave", weight: 1, seconds: [2.2, 3] },
  ],
  turns: [2, 3],
  first: "shift",
  expecting: "look",
};
const STAND_MAP: RoomMap = {
  seats: [{ x: 0, z: 0, heading: VIEW_HEADING }],
  nodes: { seat0: [0, 0] },
  links: [],
  errands: {},
  idle: { ready: STAND_IDLE, working: STAND_IDLE, waiting: STAND_IDLE },
};
const ROOM_HALF = 4.75; // 바닥 한 변의 절반
const CONTENT_TOP = 2.3; // 카메라를 맞출 때 볼 높이 (화이트보드 위 끝쯤)
const BADGE_HEIGHT = 2.9; // 전체 보기에서 팀 배지 아래쪽 끝을 붙일 높이 (방 가운데 위)
export const SELECTED_OUTLINE = "#4493f8"; // 왼쪽 목록의 선택 테두리(text-link)와 같은 파랑
export const HOVER_OUTLINE = "#93c5fd";

// 카메라는 늘 같은 방향(오른쪽 앞 위)에서 본다. 정사영이라 거리는 보이는 크기와 상관없고, 화면 크기는 zoom으로 정한다
export const VIEW_OFFSET = new Vector3(30, 27, 30);
const VIEW = new Matrix4().lookAt(VIEW_OFFSET, new Vector3(0, 0, 0), new Vector3(0, 1, 0));
const SCREEN_RIGHT = new Vector3().setFromMatrixColumn(VIEW, 0); // 화면 오른쪽 방향 (월드 좌표)
const SCREEN_UP = new Vector3().setFromMatrixColumn(VIEW, 1); // 화면 위쪽 방향
const FIT_MARGIN = 1.1; // 예전 drei Bounds margin과 같은 여백
const POINT = new Vector3(); // 매 장면 새로 만들지 않고 다시 쓰는 임시 점
const PULSE_SECONDS = 1.2; // [추가 12/22] 방을 고른 순간의 강조 길이 (카메라가 거의 도착하는 0.6초보다 조금 길게)
const STILL_TIME = 1; // [추가 12/22] 움직임 줄이기에서 보여 줄 자세의 시각(초): 눈을 뜬 순간

// [추가 12/22] 동작 계산에 쓰는 시간(초). 움직임 줄이기에서는 장면을 필요할 때만 그리므로(frameloop "demand"),
// 늘 같은 시각을 돌려줘서 다시 그려져도 자세가 바뀌지 않게 한다
function motionTime({ clock, frameloop }: RootState, phase: number) {
  return frameloop === "demand" ? STILL_TIME : clock.elapsedTime + phase;
}

// 화분 잎 [x, y, z, 반지름]
const LEAVES: [number, number, number, number][] = [
  [0, 0.85, 0, 0.38],
  [0.2, 1.15, 0.1, 0.28],
  [-0.18, 1.1, -0.1, 0.3],
  [0.05, 1.4, -0.05, 0.22],
];

export function Office3D({
  rooms,
  orchestrator,
  selectedRoomId,
  mode,
  onSelectRoom,
  renderAgentLabel,
  renderRoomBadge,
  renderOrchestratorLabel,
  clickActionOf,
}: {
  rooms: Team[];
  orchestrator: Agent; // 팀에 속하지 않고 지휘석에 서는 에이전트
  selectedRoomId: string;
  mode: SceneMode;
  onSelectRoom: (roomId: string) => void; // 방을 누르면 그 팀을 focus로 본다
  renderAgentLabel: (agent: Agent, index: number) => ReactNode;
  renderRoomBadge: (room: Team, index: number) => ReactNode;
  renderOrchestratorLabel: () => ReactNode;
  clickActionOf: (agent: Agent) => (() => void) | undefined; // 누를 수 있는 캐릭터면 누를 때 할 일, 아니면 undefined
}) {
  // 움직임 줄이기를 켠 사용자는 장면을 필요할 때만 그리고, 카메라도 미끄러지지 않고 바로 옮긴다 (브라우저에서만 불러오는 파일이라 window를 바로 씀)
  const [reduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const labelsRef = useRef<(HTMLDivElement | null)[]>([]);
  const selected = rooms.find((room) => room.id === selectedRoomId) ?? rooms[0];
  const [sx, , sz] = CAMPUS_OFFSETS[selected.id];
  const seated = selected.agents.slice(0, SEATS.length);
  // [추가 12/22] 방마다 캐릭터 움직임. 보기 방식을 바꿔도 이어지도록 여기서 한 번만 만들고, 값은 OfficeUnit이 매 장면 바꾼다 (React 상태로 갱신하지 않음)
  const [motions] = useState(() => new Map(rooms.map((room) => [room.id, createRoomMotion(room.id, room.agents)])));
  const actors = motions.get(selected.id)?.actors ?? [];
  const [standMotion] = useState(() => {
    const motion = createRoomMotion("stand", [orchestrator], STAND_MAP);
    motion.actors[0].sit = 0; // 앉지 않고 처음부터 서 있음
    return motion;
  });

  // 화면에 띄울 표 (겹치지 않게 보기 방식마다 하나만): 전체 보기는 방마다 팀 배지와 맨 뒤에 오케스트레이터 이름표, 한 팀 보기는 그 팀 에이전트 이름표
  // [수정 12/22] 이름표는 걸어 다니는 캐릭터를 따라가도록 매 장면 자리를 다시 묻는다
  const anchorOf = (index: number): Vec3 => {
    if (mode === "all") {
      if (index === rooms.length) return [STAND_AT[0], LABEL_HEIGHT + STAND_RISE, STAND_AT[2]];
      const [x, , z] = CAMPUS_OFFSETS[rooms[index].id];
      return [x, BADGE_HEIGHT, z];
    }
    const actor = actors[index];
    return [sx + actor.x, LABEL_HEIGHT + standing(actor) * STAND_RISE, sz + actor.z];
  };

  return (
    // Canvas는 자기 상자에 position: relative를 직접 넣어서, 위치는 바깥 상자로 잡는다. 화면 밖으로 나간 표가 스크롤을 만들지 않게 자른다
    <div className="absolute inset-0 overflow-hidden">
      <Canvas
        orthographic
        shadows="percentage"
        dpr={[1, 2]}
        frameloop={reduceMotion ? "demand" : "always"}
        camera={{ position: [30, 27, 30], zoom: 20, near: 0.1, far: 200 }}
      >
        {/* [수정 12/22] 고르게 퍼지는 빛을 줄이고 해(그림자 만드는 빛)를 키워 방과 캐릭터의 깊이가 보이게 함. 그늘진 쪽은 약한 푸른 빛으로 받침 */}
        <ambientLight intensity={0.5} />
        <hemisphereLight args={["#ffffff", "#cbd5e1", 0.7]} />
        <directionalLight position={[-18, 12, 4]} intensity={0.4} color="#dbeafe" />
        {/* 그림자 범위를 5개 방 전체로 넓힘 (그림자 맵은 한 장 그대로) */}
        <directionalLight
          position={[12, 26, 20]}
          intensity={2.2}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-22}
          shadow-camera-right={22}
          shadow-camera-top={22}
          shadow-camera-bottom={-22}
          shadow-camera-near={1}
          shadow-camera-far={70}
        />
        {/* 카메라를 먼저 옮기고(같은 장면에서) 표 위치를 계산하도록 CameraRig를 LabelTracker보다 앞에 둔다 */}
        <CameraRig mode={mode} selectedRoomId={selected.id} reduceMotion={reduceMotion} />
        {rooms.map((room, roomIndex) => (
          <OfficeUnit
            key={room.id}
            room={room}
            roomIndex={roomIndex}
            motion={motions.get(room.id)}
            focused={mode === "focus" && room.id === selected.id}
            highlighted={mode === "all" && room.id === selected.id}
            onSelect={() => onSelectRoom(room.id)}
            clickActionOf={clickActionOf}
          />
        ))}
        <OrchestratorStand agent={orchestrator} motion={standMotion} />
        <LabelTracker labelsRef={labelsRef} count={mode === "all" ? rooms.length + 1 : actors.length} anchorOf={anchorOf} spread={mode === "focus"} />
      </Canvas>
      {/* 팀 배지·이름표: 3D 장면 위에 겹친 보통 화면 요소. 첫 위치를 잡기 전에는 숨겨 둔다 */}
      {mode === "all"
        ? rooms.map((room, index) => (
            <div key={`badge-${room.id}`} ref={(element) => { labelsRef.current[index] = element; }} className="pointer-events-none invisible absolute top-0 left-0 z-10">
              {renderRoomBadge(room, index)}
            </div>
          ))
        : seated.map((agent, index) => (
            <div key={`${selected.id}-${agent.name}`} ref={(element) => { labelsRef.current[index] = element; }} className="pointer-events-none invisible absolute top-0 left-0 z-10">
              {renderAgentLabel(agent, index)}
            </div>
          ))}
      {mode === "all" && (
        <div ref={(element) => { labelsRef.current[rooms.length] = element; }} className="pointer-events-none invisible absolute top-0 left-0 z-10">
          {renderOrchestratorLabel()}
        </div>
      )}
    </div>
  );
}

// [추가 12/21] 보이는 방들의 바닥 모서리(바닥 아래~화이트보드 높이)를 화면에 투영해, 모두 들어가는 줌과 화면 가운데 점을 구한다 (drei Bounds 대신)
export function fitView(centers: Vec3[], width: number, height: number, [halfX, halfZ] = [ROOM_HALF, ROOM_HALF]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [cx, , cz] of centers) {
    for (const dx of [-halfX, halfX]) {
      for (const dz of [-halfZ, halfZ]) {
        for (const y of [-0.5, CONTENT_TOP]) {
          POINT.set(cx + dx, y, cz + dz);
          const screenX = POINT.dot(SCREEN_RIGHT);
          const screenY = POINT.dot(SCREEN_UP);
          minX = Math.min(minX, screenX);
          maxX = Math.max(maxX, screenX);
          minY = Math.min(minY, screenY);
          maxY = Math.max(maxY, screenY);
        }
      }
    }
  }
  return {
    target: new Vector3().addScaledVector(SCREEN_RIGHT, (minX + maxX) / 2).addScaledVector(SCREEN_UP, (minY + maxY) / 2),
    zoom: Math.min(width / ((maxX - minX) * FIT_MARGIN), height / ((maxY - minY) * FIT_MARGIN)),
  };
}

// [추가 12/21] 보기 방식이 바뀌면 카메라를 목표(전체 5팀 / 고른 팀)로 부드럽게 옮긴다. 창 크기가 바뀌어도 다시 맞춘다
function CameraRig({ mode, selectedRoomId, reduceMotion }: { mode: SceneMode; selectedRoomId: string; reduceMotion: boolean }) {
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const currentRef = useRef<{ target: Vector3; zoom: number } | null>(null);
  const goal = useMemo(
    () => fitView(mode === "all" ? Object.values(CAMPUS_OFFSETS) : [CAMPUS_OFFSETS[selectedRoomId]], size.width, size.height),
    [mode, selectedRoomId, size.width, size.height],
  );

  // 장면을 필요할 때만 그리는 경우(움직임 줄이기)에도 목표가 바뀌면 한 번 다시 그린다
  useEffect(() => {
    invalidate();
  }, [goal, invalidate]);

  useFrame(({ camera }, delta) => {
    const current = (currentRef.current ??= { target: goal.target.clone(), zoom: goal.zoom }); // 첫 장면은 바로 목표에서 시작
    const step = reduceMotion ? 1 : 1 - Math.exp(-delta * 6);
    current.target.lerp(goal.target, step);
    current.zoom += (goal.zoom - current.zoom) * step;
    camera.position.copy(current.target).add(VIEW_OFFSET);
    camera.lookAt(current.target);
    camera.zoom = current.zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(); // 같은 장면에서 LabelTracker가 바뀐 카메라로 표 위치를 계산하게
  });

  return null;
}

// 매 장면마다 표를 붙일 점을 화면 좌표로 바꿔 옮긴다 (카메라·캐릭터가 움직이거나 창 크기가 바뀌어도 따라감)
// [추가 12/22] spread = 캐릭터끼리 가까이 서면 뒤쪽(화면 위쪽) 이름표를 위로 밀어 겹치지 않게 한다
export function LabelTracker({
  labelsRef,
  count,
  anchorOf,
  spread,
}: {
  labelsRef: RefObject<(HTMLDivElement | null)[]>;
  count: number;
  anchorOf: (index: number) => Vec3;
  spread: boolean;
}) {
  const lifts = useRef<number[]>([]); // 이름표마다 위로 민 거리(px). 갑자기 튀지 않게 조금씩 바꿈

  useFrame(({ camera, size, frameloop }, delta) => {
    const labels = Array.from({ length: count }, (_, index) => {
      const element = labelsRef.current[index];
      const [x, y, z] = anchorOf(index);
      POINT.set(x, y, z).project(camera);
      return {
        index,
        element,
        left: ((POINT.x + 1) / 2) * size.width,
        bottom: ((1 - POINT.y) / 2) * size.height,
        width: element?.offsetWidth ?? 0,
        height: element?.offsetHeight ?? 0,
        lift: 0,
      };
    });
    if (spread) {
      // 앞쪽(화면 아래) 이름표부터 자리를 정하고, 겹치는 뒤쪽 이름표를 그 위로 올림
      const placed: typeof labels = [];
      for (const label of labels.sort((a, b) => b.bottom - a.bottom)) {
        if (label.width === 0) continue; // [추가 12/24] 좁은 화면에서 숨긴 이름표는 자리를 차지하지 않음
        for (const other of placed) {
          const near = Math.abs(label.left - other.left) < (label.width + other.width) / 2 + LABEL_GAP;
          const top = other.bottom - other.lift - other.height - LABEL_GAP;
          const bottom = label.bottom - label.lift;
          if (near && bottom > top && bottom - label.height < other.bottom - other.lift) label.lift = label.bottom - top;
        }
        placed.push(label);
      }
    }
    const step = frameloop === "demand" ? 1 : 1 - Math.exp(-delta * 8);
    for (const { index, element, left, bottom, lift } of labels) {
      if (!element) continue;
      const current = lifts.current[index] ?? 0;
      lifts.current[index] = current + (lift - current) * step;
      element.style.transform = `translate(${left}px, ${bottom - lifts.current[index]}px) translate(-50%, -100%)`;
      element.style.visibility = "visible";
    }
  });

  return null;
}

// [추가 12/21] 팀 사무실 하나 (바닥·가구 + 에이전트 3명). 지금 크게 보는 방이 아니면 눌러서 그 팀으로 갈 수 있다
function OfficeUnit({
  room,
  roomIndex,
  motion,
  focused,
  highlighted,
  onSelect,
  clickActionOf,
}: {
  room: Team;
  roomIndex: number;
  motion: RoomMotion | undefined;
  focused: boolean;
  highlighted: boolean;
  onSelect: () => void;
  clickActionOf: (agent: Agent) => (() => void) | undefined;
}) {
  const [hovered, setHovered] = useState(false);
  const selectable = !focused;
  useCursor(selectable && hovered);

  // [추가 12/22] 이 방 캐릭터 3명을 한 장면만큼 움직임. 움직임 줄이기에서는 부르지 않아 처음 자세(앉은 자리)로 멈춰 있음
  useFrame(({ frameloop }, delta) => {
    if (motion && frameloop !== "demand") stepRoom(motion, room.agents.map((agent) => agent.status), delta);
  });

  return (
    <group
      position={CAMPUS_OFFSETS[room.id]}
      onClick={
        selectable
          ? (event) => {
              event.stopPropagation();
              onSelect();
            }
          : undefined
      }
      onPointerOver={
        selectable
          ? (event) => {
              event.stopPropagation();
              setHovered(true);
            }
          : undefined
      }
      onPointerOut={selectable ? () => setHovered(false) : undefined}
    >
      {(highlighted || (selectable && hovered)) && <RoomOutline color={highlighted ? SELECTED_OUTLINE : HOVER_OUTLINE} />}
      {focused && <SelectPulse />}
      <Room />
      {motion?.actors.map((actor) => {
        const agent = room.agents[actor.index];
        const seat = SEATS[actor.index];
        const phase = actor.index * 1.7 + roomIndex * 0.9; // 방마다 숨쉬기·깜빡임이 똑같이 겹치지 않게 조금씩 어긋나게
        return (
          <group key={agent.name}>
            <group position={[seat.x, 0, seat.z]} rotation={[0, seat.heading, 0]}>
              <Chair actor={actor} />
              <Desk actor={actor} working={agent.status === "working"} phase={phase} />
            </group>
            <Worker
              actor={actor}
              waiting={agent.status === "waiting"}
              look={LOOKS[agent.name] ?? DEFAULT_LOOK}
              phase={phase}
              onClick={focused ? clickActionOf(agent) : undefined}
            />
          </group>
        );
      })}
    </group>
  );
}

// [추가 12/24] 둥근 지휘석과 그 위에 선 오케스트레이터 (캐릭터는 팀 방과 같은 것을 씀)
function OrchestratorStand({ agent, motion }: { agent: Agent; motion: RoomMotion }) {
  const [actor] = motion.actors;

  useFrame(({ frameloop }, delta) => {
    if (frameloop !== "demand") stepRoom(motion, [agent.status], delta);
  });

  return (
    <group position={STAND_AT}>
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <cylinderGeometry args={[STAND_RADIUS, STAND_RADIUS, 0.5, 48]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <cylinderGeometry args={[STAND_RADIUS - 0.25, STAND_RADIUS - 0.25, 0.024, 48]} />
        <meshStandardMaterial color="#bfdbfe" roughness={1} />
      </mesh>
      <Worker actor={actor} waiting={agent.status === "waiting"} look={LOOKS[agent.name] ?? DEFAULT_LOOK} phase={0} onClick={undefined} />
    </group>
  );
}

// [추가 12/21] 바닥 둘레 파란 테두리 (전체 보기에서 고른 팀·마우스를 올린 팀)
function RoomOutline({ color }: { color: string }) {
  return (
    // 바닥(9.5, 윗면 높이 0)보다 조금 넓고 낮게 깔아 바닥 둘레로만 비쳐 보이게 함 (둥근 반지름은 두께의 절반보다 작아야 모양이 안 깨짐)
    <RoundedBox args={[10.1, 0.3, 10.1]} radius={0.12} smoothness={4} position={[0, -0.4, 0]}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
    </RoundedBox>
  );
}

// [추가 12/22] 방을 고른 순간의 짧은 강조: 카메라가 다가가는 동안 바닥 둘레가 파랗게 켜졌다가 넓어지며 사라진다
// 그 방을 보기 시작할 때마다 새로 붙어서 한 번만 재생된다. 움직임 줄이기에서는 보여 주지 않는다
function SelectPulse() {
  const still = useThree((state) => state.frameloop === "demand");
  const ring = useRef<Group>(null);
  const material = useRef<MeshStandardMaterial>(null);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    if (!ring.current || !material.current) return;
    elapsed.current += delta;
    const progress = Math.min(elapsed.current / PULSE_SECONDS, 1);
    ring.current.visible = progress < 1;
    ring.current.scale.set(1 + progress * 0.05, 1, 1 + progress * 0.05);
    material.current.opacity = 1 - progress * progress; // 카메라가 도착할 때까지는 또렷하다가 끝에서 빨리 사라짐
  });

  if (still) return null;
  return (
    <group ref={ring}>
      <RoundedBox args={[10.3, 0.3, 10.3]} radius={0.12} smoothness={4} position={[0, -0.4, 0]}>
        <meshStandardMaterial ref={material} color={SELECTED_OUTLINE} emissive={SELECTED_OUTLINE} emissiveIntensity={0.7} transparent />
      </RoundedBox>
    </group>
  );
}

// 누를 수 있는 캐릭터 감싸기: onClick이 없으면 그냥 그대로 보여 줌
function Clickable({ onClick, children }: { onClick: (() => void) | undefined; children: ReactNode }) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered); // 올리면 손가락 커서

  if (!onClick) return <group>{children}</group>;
  return (
    <group
      scale={hovered ? 1.06 : 1}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {children}
    </group>
  );
}

// 바닥과 공용 가구 (뒤쪽 화이트보드·왼쪽 회의 테이블·왼쪽 벽 소파·구석 화분)
function Room() {
  return (
    <>
      <RoundedBox args={[9.5, 0.5, 9.5]} radius={0.25} smoothness={4} position={[0, -0.25, 0]} receiveShadow>
        <meshStandardMaterial color="#e2e8f0" roughness={0.95} />
      </RoundedBox>

      <group position={[-1.5, 0, -4.3]}>
        <RoundedBox args={[2.4, 1.4, 0.08]} radius={0.04} position={[0, 1.45, 0]} castShadow>
          <meshStandardMaterial color="#ffffff" />
        </RoundedBox>
        <mesh position={[-0.4, 1.5, 0.05]}>
          <boxGeometry args={[0.9, 0.5, 0.01]} />
          <meshStandardMaterial color="#e0f2fe" />
        </mesh>
        {[1.6, 1.4].map((y) => (
          <mesh key={y} position={[0.6, y, 0.05]}>
            <boxGeometry args={[0.6, 0.06, 0.01]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        ))}
        {[-1, 1].map((x) => (
          <mesh key={x} position={[x, 0.4, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.8, 8]} />
            <meshStandardMaterial color="#a1a1aa" />
          </mesh>
        ))}
      </group>

      <group position={[-2.4, 0, -1.6]}>
        <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.8, 0.8, 0.07, 40]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.08, 0.12, 0.7, 12]} />
          <meshStandardMaterial color="#e4e4e7" />
        </mesh>
      </group>

      <group position={[-4.0, 0, 3.0]} rotation={[0, -Math.PI / 2, 0]}>
        <RoundedBox args={[2.2, 0.4, 0.9]} radius={0.15} position={[0, 0.3, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
        </RoundedBox>
        <RoundedBox args={[2.2, 0.6, 0.25]} radius={0.12} position={[0, 0.65, 0.35]} castShadow>
          <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
        </RoundedBox>
      </group>

      <Plant position={[-4.1, 0, -4.1]} />
      <Plant position={[4.1, 0, -4.1]} />
      <Plant position={[4.1, 0, 2.6]} />
    </>
  );
}

export function Plant({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.22, 0.5, 20]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      {LEAVES.map(([x, y, z, radius]) => (
        <mesh key={`${x}-${y}`} position={[x, y, z]} castShadow>
          <sphereGeometry args={[radius, 16, 16]} />
          <meshStandardMaterial color="#22c55e" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

// [수정 12/22] 캐릭터가 일어나면 뒤로 빠지고, 앉으면 다시 들어간다
export function Chair({ actor }: { actor: Actor }) {
  const chair = useRef<Group>(null);

  useFrame(() => {
    if (chair.current) chair.current.position.z = -CHAIR_PULL * actor.chairOut;
  });

  return (
    <group ref={chair}>
      <mesh position={[0, 0.42, 0.05]} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.08, 24]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.8} />
      </mesh>
      <RoundedBox args={[0.55, 0.55, 0.08]} radius={0.04} position={[0, 0.78, -0.3]} castShadow>
        <meshStandardMaterial color="#94a3b8" roughness={0.8} />
      </RoundedBox>
      <mesh position={[0, 0.2, 0.05]}>
        <cylinderGeometry args={[0.035, 0.035, 0.38, 8]} />
        <meshStandardMaterial color="#a1a1aa" />
      </mesh>
      <mesh position={[0, 0.03, 0.05]}>
        <cylinderGeometry args={[0.25, 0.25, 0.04, 16]} />
        <meshStandardMaterial color="#a1a1aa" />
      </mesh>
    </group>
  );
}

// 캐릭터 앞 책상: 작업 중인 캐릭터가 자리에 있으면 모니터 화면이 은은하게 깜빡이고, 책상 앞쪽에 작업 표시가 뜬다
export function Desk({ actor, working, phase }: { actor: Actor; working: boolean; phase: number }) {
  const screen = useRef<MeshStandardMaterial>(null);

  useFrame((state) => {
    if (!screen.current) return;
    screen.current.emissiveIntensity = working && actor.atHome ? 0.5 + Math.sin(motionTime(state, phase) * 3) * 0.15 : 0.12;
  });

  return (
    <group position={[0, 0, 0.6]}>
      <RoundedBox args={[1.5, 0.08, 0.75]} radius={0.03} position={[0, 0.76, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#ffffff" />
      </RoundedBox>
      {[-0.68, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.37, 0]}>
          <boxGeometry args={[0.06, 0.74, 0.68]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      ))}
      <mesh position={[0, 0.9, 0.2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.22, 12]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      <RoundedBox args={[0.85, 0.52, 0.06]} radius={0.02} position={[0, 1.18, 0.2]} castShadow>
        <meshStandardMaterial color="#64748b" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 1.18, 0.165]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.76, 0.43]} />
        <meshStandardMaterial ref={screen} color="#dbeafe" emissive="#60a5fa" emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, 0.815, -0.2]}>
        <boxGeometry args={[0.55, 0.03, 0.16]} />
        <meshStandardMaterial color="#cbd5e1" />
      </mesh>
      {working && <WorkMark actor={actor} phase={phase} />}
    </group>
  );
}

// [추가 12/22] 책상 위 작은 작업 표시: 파란 점 세 개가 차례로 떠오른다. 타이핑하거나 화면을 볼 때 커지고, 다른 일을 하면 작아져 사라진다
// 모니터 화면은 카메라 반대쪽을 보므로, 카메라에서 보이는 모니터 뒤 책상 가장자리에 둔다
function WorkMark({ actor, phase }: { actor: Actor; phase: number }) {
  const mark = useRef<Group>(null);
  const dots = useRef<(Mesh | null)[]>([]);

  useFrame((state, delta) => {
    if (!mark.current) return;
    const goal = actor.atHome && (actor.action === "type" || actor.action === "read") ? 1 : 0;
    const scale = mark.current.scale.x + (goal - mark.current.scale.x) * (1 - Math.exp(-Math.min(delta, 0.1) * 8));
    mark.current.scale.setScalar(scale);
    mark.current.visible = scale > 0.02;
    const t = motionTime(state, phase);
    dots.current.forEach((dot, index) => {
      dot?.position.setY(Math.max(0, Math.sin(t * 3.5 - index * 0.9)) * 0.09);
    });
  });

  return (
    <group ref={mark} position={[0, 0.88, 0.31]}>
      {[-0.16, 0, 0.16].map((x, index) => (
        <mesh key={x} ref={(mesh) => { dots.current[index] = mesh; }} position={[x, 0, 0]}>
          <sphereGeometry args={[0.055, 16, 16]} />
          <meshStandardMaterial color="#2563eb" emissive="#3b82f6" emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

// [추가 12/22] 방 안을 돌아다니는 캐릭터 하나: 위치와 방향을 옮기고, 승인 대기 느낌표가 같이 따라간다
export function Worker({
  actor,
  waiting,
  look,
  phase,
  onClick,
}: {
  actor: Actor;
  waiting: boolean;
  look: Look;
  phase: number;
  onClick: (() => void) | undefined;
}) {
  const place = useRef<Group>(null);
  const facing = useRef<Group>(null);

  useFrame(() => {
    place.current?.position.set(actor.x, standing(actor) * STAND_RISE, actor.z);
    if (facing.current) facing.current.rotation.y = actor.heading;
  });

  return (
    <group ref={place}>
      <Clickable onClick={onClick}>
        <group ref={facing}>
          <Character actor={actor} look={look} phase={phase} />
        </group>
      </Clickable>
      {waiting && <AlertMark phase={phase} />}
    </group>
  );
}

// 작은 캐릭터 (앞 = +z). 팔은 어깨, 머리는 목, 다리는 엉덩이와 무릎을 축으로 돌린다. 각도는 office-motion.ts가 정함
function Character({ actor, look, phase }: { actor: Actor; look: Look; phase: number }) {
  const body = useRef<Group>(null);
  const head = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const legs = useRef<(Group | null)[]>([]);
  const knees = useRef<(Group | null)[]>([]);

  useFrame((state) => {
    if (!body.current || !head.current || !eyes.current || !leftArm.current || !rightArm.current) return;
    const t = motionTime(state, phase);
    const { pose, stride, gait } = actor;

    body.current.position.y = Math.sin(t * 2) * 0.015 + Math.abs(Math.cos(stride)) * 0.04 * gait; // 숨쉬기 + 걸을 때 들썩임
    body.current.rotation.set(pose.bodyPitch, pose.bodyYaw, pose.bodyRoll);
    head.current.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);
    eyes.current.position.x = pose.eyeX;
    eyes.current.scale.y = t % 3.6 < 0.12 ? 0.15 : 1; // 3.6초마다 깜빡임
    leftArm.current.rotation.set(pose.leftX, 0, pose.leftZ);
    rightArm.current.rotation.set(pose.rightX, 0, pose.rightZ);
    for (const side of [0, 1] as const) {
      const { hip, knee } = legAngles(actor, side);
      legs.current[side]?.rotation.set(hip, 0, 0);
      knees.current[side]?.rotation.set(knee, 0, 0);
    }
  });

  return (
    <group>
      {/* 다리: 몸을 숙이거나 돌려도 발은 제자리에 있도록 몸과 따로 둠 */}
      {[-0.12, 0.12].map((x, side) => (
        <group key={x} ref={(leg) => { legs.current[side] = leg; }} position={[x, HIP_HEIGHT, 0.04]}>
          <mesh position={[0, -THIGH / 2, 0]} castShadow>
            <capsuleGeometry args={[0.09, THIGH, 6, 12]} />
            <meshStandardMaterial color={PANTS} roughness={0.7} />
          </mesh>
          <group ref={(knee) => { knees.current[side] = knee; }} position={[0, -THIGH, 0]}>
            <mesh position={[0, -SHIN / 2, 0]} castShadow>
              <capsuleGeometry args={[FOOT, SHIN, 6, 12]} />
              <meshStandardMaterial color={PANTS} roughness={0.7} />
            </mesh>
          </group>
        </group>
      ))}
      <group ref={body}>
        <mesh position={[0, 0.82, 0]} castShadow>
          <capsuleGeometry args={[0.25, 0.26, 8, 16]} />
          <meshStandardMaterial color={look.shirt} roughness={0.7} />
        </mesh>
        {look.outfit}
        <group ref={leftArm} position={[-0.31, 1.0, 0]}>
          <Arm color={look.shirt} hand={look.hand} />
        </group>
        <group ref={rightArm} position={[0.31, 1.0, 0]}>
          <Arm color={look.shirt} hand={look.hand} />
        </group>

        <group ref={head} position={[0, 1.38, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.34, 32, 32]} />
            <meshStandardMaterial color={SKIN} roughness={0.6} />
          </mesh>
          <Hair color={look.hair} hairStyle={look.hairStyle ?? actor.index} />
          {look.headwear}
          <group ref={eyes} position={[0, 0.02, 0.31]}>
            {[-0.11, 0.11].map((x) => (
              <mesh key={x} position={[x, 0, 0]}>
                <sphereGeometry args={[0.04, 12, 12]} />
                <meshStandardMaterial color="#1f2937" />
              </mesh>
            ))}
          </group>
          {[-0.19, 0.19].map((x) => (
            <mesh key={x} position={[x, -0.08, 0.28]} scale={[1, 0.6, 0.4]}>
              <sphereGeometry args={[0.05, 12, 12]} />
              <meshStandardMaterial color="#fda4af" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

// 승인 대기 느낌표: 캐릭터가 어느 쪽을 보든 화면에서 머리 왼쪽에 오도록, 캐릭터 회전 바깥(Worker의 위치 묶음)에 놓는다
// (위치 (-0.42, 0, 0.42)는 카메라에서 보면 똑바로 왼쪽이라 머리 위 이름표와 겹치지 않음)
function AlertMark({ phase }: { phase: number }) {
  const mark = useRef<Group>(null);

  useFrame((state) => {
    if (!mark.current) return;
    const t = motionTime(state, phase);
    mark.current.position.y = 1.55 + Math.sin(t * 3) * 0.06;
    mark.current.rotation.y = t * 1.5;
  });

  return (
    <group ref={mark} position={[-0.42, 1.55, 0.42]}>
      <mesh position={[0, 0.12, 0]}>
        <capsuleGeometry args={[0.06, 0.16, 4, 12]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, -0.13, 0]}>
        <sphereGeometry args={[0.065, 16, 16]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

// [추가 12/24] 넥타이: 가슴 앞의 매듭과 아래로 늘어진 천
function Tie() {
  return (
    <group position={[0, 0.98, 0.25]}>
      <mesh>
        <boxGeometry args={[0.1, 0.07, 0.05]} />
        <meshStandardMaterial color="#ffffff" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.16, 0.01]}>
        <boxGeometry args={[0.08, 0.26, 0.03]} />
        <meshStandardMaterial color="#ffffff" roughness={0.7} />
      </mesh>
    </group>
  );
}

// 팔: 어깨(원점)에서 아래로 늘어진 소매와 손
function Arm({ color, hand = SKIN }: { color: string; hand?: string }) {
  return (
    <>
      <mesh position={[0, -0.2, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.26, 6, 12]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.4, 0]}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial color={hand} roughness={0.6} />
      </mesh>
    </>
  );
}

// 머리카락: 윗머리(앞쪽을 살짝 들어 올린 반구) + 옆·뒤를 덮는 뒷머리, 자리마다 모양을 바꿈 (0 올림머리 · 1 양갈래 · 2 단발 · 라운지만 3 포니테일 · 4 긴 머리)
function Hair({ color, hairStyle }: { color: string; hairStyle: number }) {
  const material = <meshStandardMaterial color={color} roughness={0.8} />;

  return (
    <group>
      <mesh rotation={[-0.35, 0, 0]} castShadow>
        <sphereGeometry args={[0.37, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        {material}
      </mesh>
      <mesh position={[0, -0.06, -0.06]}>
        <sphereGeometry args={[0.35, 32, 32]} />
        {material}
      </mesh>
      {hairStyle === 0 && (
        <mesh position={[0, 0.38, -0.12]} castShadow>
          <sphereGeometry args={[0.15, 20, 20]} />
          {material}
        </mesh>
      )}
      {hairStyle === 1 &&
        [-0.36, 0.36].map((x) => (
          <mesh key={x} position={[x, -0.05, -0.08]} castShadow>
            <sphereGeometry args={[0.13, 20, 20]} />
            {material}
          </mesh>
        ))}
      {hairStyle === 3 && (
        <mesh position={[0, -0.02, -0.42]} rotation={[0.45, 0, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.26, 6, 12]} />
          {material}
        </mesh>
      )}
      {hairStyle === 4 && (
        <mesh position={[0, -0.28, -0.16]} scale={[1, 1, 0.6]} castShadow>
          <capsuleGeometry args={[0.29, 0.2, 6, 16]} />
          {material}
        </mesh>
      )}
    </group>
  );
}
