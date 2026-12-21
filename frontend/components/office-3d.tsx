"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox, useCursor } from "@react-three/drei";
import { Matrix4, Vector3, type Group, type MeshStandardMaterial } from "three";

import type { Agent, AgentStatus, Room as Team } from "@/components/agent-office-sample";

// [추가 12/21] 관리자 사무실 3D 장면 (components/agent-office.tsx가 next/dynamic으로 브라우저에서만 불러옴)
// 캐릭터·가구는 모델 파일 없이 둥근 도형을 조합해 코드로 만들고, 상태별 동작도 코드로 움직인다
//   작업 중(working) = 키보드 타이핑 · 승인 대기(waiting) = 손 흔들기 + 머리 옆 느낌표(AlertMark) · 준비됨(ready) = 두리번거리기
//   모두 숨쉬듯 들썩이고 가끔 눈을 깜빡인다
// 이름표(이름·상태)는 agent-office.tsx가 renderLabel로 넘기고, 여기서는 캐릭터 머리 위 화면 위치로 옮기기만 한다
//   drei Html은 이름표마다 React 루트를 따로 만들어서, 개발 모드(StrictMode)에서 루트가 겹쳐 이름표가 사라져 쓰지 않음
// [추가 12/21] clickActionOf가 동작을 돌려주는 에이전트(페르소나 관리자)는 캐릭터를 누를 수 있다 (올리면 손가락 커서·살짝 커짐)
// [수정 12/21] 5개 팀 사무실을 한 장면(캔버스 하나)에 십자로 놓고, 보기 방식(mode)에 따라 카메라만 옮긴다 (안티그래비티 명세 all-five-teams-3d-spec.md)
//   all(전체 라운지) = 5팀이 다 보이게 줌 + 방마다 팀 배지 하나 · focus(한 팀) = 고른 팀으로 줌 + 그 팀 에이전트 이름표 3개
//   다른 팀 방을 누르면(또는 배지를 누르면) 그 팀으로 옮겨 간다. 페르소나 관리자 캐릭터는 focus로 보는 팀에서만 누를 수 있다

export type SceneMode = "all" | "focus";
type Vec3 = [number, number, number];
type Look = { hair: string; shirt: string };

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
};
const DEFAULT_LOOK: Look = { hair: "#a8a29e", shirt: "#e7e5e4" };
const SKIN = "#ffdcc5";
const PANTS = "#64748b";

// 1·2·3번 에이전트 자리: 화면에서 왼쪽·가운데 앞·오른쪽에 오도록 놓아 머리 위 이름표가 겹치지 않게 함
// rotation = 캐릭터가 책상을 바라보는 방향(y축 회전). 카메라가 오른쪽 앞 위에서 보므로 얼굴이 비스듬히 보임
const SEATS: { position: Vec3; rotation: number }[] = [
  { position: [-2.1, 0, 1.6], rotation: Math.PI / 2 },
  { position: [1.0, 0, 1.0], rotation: 0 },
  { position: [1.3, 0, -2.4], rotation: Math.PI / 2 },
];
const LABEL_HEIGHT = 2.05; // 이름표 아래쪽 끝을 붙일 높이 (머리 위). 이름표가 길어지면 위로 늘어나서 머리·느낌표를 가리지 않음

// [추가 12/21] 팀 사무실 가운데 자리 [x, 0, z]: 바닥 9.5 + 통로 3.5 = 13 간격의 십자(+) 배치
// 카메라가 오른쪽 앞 위에서 비스듬히 보므로 화면에는 위 2개 · 가운데 1개 · 아래 2개로 보인다
const CAMPUS_OFFSETS: Record<string, Vec3> = {
  marketing: [0, 0, 0], // 가운데
  "new-project": [-13, 0, 0], // 화면 왼쪽 위
  "dev-qa": [0, 0, -13], // 화면 오른쪽 위
  "product-design": [0, 0, 13], // 화면 왼쪽 아래
  "ops-admin": [13, 0, 0], // 화면 오른쪽 아래
};
const ROOM_HALF = 4.75; // 바닥 한 변의 절반
const CONTENT_TOP = 2.3; // 카메라를 맞출 때 볼 높이 (화이트보드 위 끝쯤)
const BADGE_HEIGHT = 2.9; // 전체 보기에서 팀 배지 아래쪽 끝을 붙일 높이 (방 가운데 위)
const SELECTED_OUTLINE = "#4493f8"; // 왼쪽 목록의 선택 테두리(text-link)와 같은 파랑
const HOVER_OUTLINE = "#93c5fd";

// 카메라는 늘 같은 방향(오른쪽 앞 위)에서 본다. 정사영이라 거리는 보이는 크기와 상관없고, 화면 크기는 zoom으로 정한다
const VIEW_OFFSET = new Vector3(30, 27, 30);
const VIEW = new Matrix4().lookAt(VIEW_OFFSET, new Vector3(0, 0, 0), new Vector3(0, 1, 0));
const SCREEN_RIGHT = new Vector3().setFromMatrixColumn(VIEW, 0); // 화면 오른쪽 방향 (월드 좌표)
const SCREEN_UP = new Vector3().setFromMatrixColumn(VIEW, 1); // 화면 위쪽 방향
const FIT_MARGIN = 1.1; // 예전 drei Bounds margin과 같은 여백
const POINT = new Vector3(); // 매 장면 새로 만들지 않고 다시 쓰는 임시 점

// 화분 잎 [x, y, z, 반지름]
const LEAVES: [number, number, number, number][] = [
  [0, 0.85, 0, 0.38],
  [0.2, 1.15, 0.1, 0.28],
  [-0.18, 1.1, -0.1, 0.3],
  [0.05, 1.4, -0.05, 0.22],
];

export function Office3D({
  rooms,
  selectedRoomId,
  mode,
  onSelectRoom,
  renderAgentLabel,
  renderRoomBadge,
  clickActionOf,
}: {
  rooms: Team[];
  selectedRoomId: string;
  mode: SceneMode;
  onSelectRoom: (roomId: string) => void; // 방을 누르면 그 팀을 focus로 본다
  renderAgentLabel: (agent: Agent, index: number) => ReactNode;
  renderRoomBadge: (room: Team, index: number) => ReactNode;
  clickActionOf: (agent: Agent) => (() => void) | undefined; // 누를 수 있는 캐릭터면 누를 때 할 일, 아니면 undefined
}) {
  // 움직임 줄이기를 켠 사용자는 장면을 필요할 때만 그리고, 카메라도 미끄러지지 않고 바로 옮긴다 (브라우저에서만 불러오는 파일이라 window를 바로 씀)
  const [reduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const labelsRef = useRef<(HTMLDivElement | null)[]>([]);
  const selected = rooms.find((room) => room.id === selectedRoomId) ?? rooms[0];
  const [sx, , sz] = CAMPUS_OFFSETS[selected.id];
  const seated = selected.agents.slice(0, SEATS.length);

  // 화면에 띄울 표 (겹치지 않게 보기 방식마다 하나만): 전체 보기는 방마다 팀 배지, 한 팀 보기는 그 팀 에이전트 이름표
  const anchors: Vec3[] =
    mode === "all"
      ? rooms.map((room) => {
          const [x, , z] = CAMPUS_OFFSETS[room.id];
          return [x, BADGE_HEIGHT, z];
        })
      : seated.map((_, index) => [sx + SEATS[index].position[0], LABEL_HEIGHT, sz + SEATS[index].position[2]]);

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
        <ambientLight intensity={0.9} />
        <hemisphereLight args={["#ffffff", "#e7e5e4", 0.6]} />
        {/* 그림자 범위를 5개 방 전체로 넓힘 (그림자 맵은 한 장 그대로) */}
        <directionalLight
          position={[12, 26, 20]}
          intensity={1.4}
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
            focused={mode === "focus" && room.id === selected.id}
            highlighted={mode === "all" && room.id === selected.id}
            onSelect={() => onSelectRoom(room.id)}
            clickActionOf={clickActionOf}
          />
        ))}
        <LabelTracker labelsRef={labelsRef} anchors={anchors} />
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
    </div>
  );
}

// [추가 12/21] 보이는 방들의 바닥 모서리(바닥 아래~화이트보드 높이)를 화면에 투영해, 모두 들어가는 줌과 화면 가운데 점을 구한다 (drei Bounds 대신)
function fitView(centers: Vec3[], width: number, height: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [cx, , cz] of centers) {
    for (const dx of [-ROOM_HALF, ROOM_HALF]) {
      for (const dz of [-ROOM_HALF, ROOM_HALF]) {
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

// 매 장면마다 표를 붙일 점을 화면 좌표로 바꿔 옮긴다 (카메라가 움직이거나 창 크기가 바뀌어도 따라감)
function LabelTracker({ labelsRef, anchors }: { labelsRef: RefObject<(HTMLDivElement | null)[]>; anchors: Vec3[] }) {
  useFrame(({ camera, size }) => {
    anchors.forEach(([x, y, z], index) => {
      const element = labelsRef.current[index];
      if (!element) return;
      POINT.set(x, y, z).project(camera);
      const left = ((POINT.x + 1) / 2) * size.width;
      const top = ((1 - POINT.y) / 2) * size.height;
      element.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
      element.style.visibility = "visible";
    });
  });

  return null;
}

// [추가 12/21] 팀 사무실 하나 (바닥·가구 + 에이전트 3명). 지금 크게 보는 방이 아니면 눌러서 그 팀으로 갈 수 있다
function OfficeUnit({
  room,
  roomIndex,
  focused,
  highlighted,
  onSelect,
  clickActionOf,
}: {
  room: Team;
  roomIndex: number;
  focused: boolean;
  highlighted: boolean;
  onSelect: () => void;
  clickActionOf: (agent: Agent) => (() => void) | undefined;
}) {
  const [hovered, setHovered] = useState(false);
  const selectable = !focused;
  useCursor(selectable && hovered);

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
      <Room />
      {room.agents.slice(0, SEATS.length).map((agent, index) => {
        const phase = index * 1.7 + roomIndex * 0.9; // 방마다 움직임이 똑같이 겹치지 않게 조금씩 어긋나게
        return (
          <group key={agent.name} position={SEATS[index].position} rotation={[0, SEATS[index].rotation, 0]}>
            <Chair />
            <Desk working={agent.status === "working"} phase={phase} />
            <Clickable onClick={focused ? clickActionOf(agent) : undefined}>
              <Character status={agent.status} look={LOOKS[agent.name] ?? DEFAULT_LOOK} phase={phase} hairStyle={index % 3} />
            </Clickable>
            {agent.status === "waiting" && <AlertMark seatRotation={SEATS[index].rotation} phase={phase} />}
          </group>
        );
      })}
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
        <meshStandardMaterial color="#fafafa" roughness={0.9} />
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
          <meshStandardMaterial color="#f4f4f5" roughness={0.9} />
        </RoundedBox>
        <RoundedBox args={[2.2, 0.6, 0.25]} radius={0.12} position={[0, 0.65, 0.35]} castShadow>
          <meshStandardMaterial color="#f4f4f5" roughness={0.9} />
        </RoundedBox>
      </group>

      <Plant position={[-4.1, 0, -4.1]} />
      <Plant position={[4.1, 0, -4.1]} />
      <Plant position={[4.1, 0, 2.6]} />
    </>
  );
}

function Plant({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.22, 0.5, 20]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      {LEAVES.map(([x, y, z, radius]) => (
        <mesh key={`${x}-${y}`} position={[x, y, z]} castShadow>
          <sphereGeometry args={[radius, 16, 16]} />
          <meshStandardMaterial color="#4ade80" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function Chair() {
  return (
    <group>
      <mesh position={[0, 0.42, 0.05]} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.08, 24]} />
        <meshStandardMaterial color="#f4f4f5" />
      </mesh>
      <RoundedBox args={[0.55, 0.55, 0.08]} radius={0.04} position={[0, 0.78, -0.3]} castShadow>
        <meshStandardMaterial color="#f4f4f5" />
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

// 캐릭터 앞 책상: 작업 중이면 모니터 화면이 은은하게 깜빡인다
function Desk({ working, phase }: { working: boolean; phase: number }) {
  const screen = useRef<MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (!screen.current) return;
    screen.current.emissiveIntensity = working ? 0.5 + Math.sin((clock.elapsedTime + phase) * 3) * 0.15 : 0.12;
  });

  return (
    <group position={[0, 0, 0.6]}>
      <RoundedBox args={[1.5, 0.08, 0.75]} radius={0.03} position={[0, 0.76, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#ffffff" />
      </RoundedBox>
      {[-0.68, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.37, 0]}>
          <boxGeometry args={[0.06, 0.74, 0.68]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      ))}
      <mesh position={[0, 0.9, 0.2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.22, 12]} />
        <meshStandardMaterial color="#d4d4d8" />
      </mesh>
      <RoundedBox args={[0.85, 0.52, 0.06]} radius={0.02} position={[0, 1.18, 0.2]} castShadow>
        <meshStandardMaterial color="#d4d4d8" />
      </RoundedBox>
      <mesh position={[0, 1.18, 0.165]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.76, 0.43]} />
        <meshStandardMaterial ref={screen} color="#dbeafe" emissive="#60a5fa" emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, 0.815, -0.2]}>
        <boxGeometry args={[0.55, 0.03, 0.16]} />
        <meshStandardMaterial color="#e4e4e7" />
      </mesh>
    </group>
  );
}

// 의자에 앉은 작은 캐릭터 (앞 = +z, 책상 쪽). 팔은 어깨를 축으로, 머리는 목을 축으로 돌린다
function Character({ status, look, phase, hairStyle }: { status: AgentStatus; look: Look; phase: number; hairStyle: number }) {
  const body = useRef<Group>(null);
  const head = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);

  useFrame(({ clock }) => {
    if (!body.current || !head.current || !eyes.current || !leftArm.current || !rightArm.current) return;
    const t = clock.elapsedTime + phase;

    body.current.position.y = Math.sin(t * 2) * 0.015; // 숨쉬기
    eyes.current.scale.y = t % 3.6 < 0.12 ? 0.15 : 1; // 3.6초마다 깜빡임

    if (status === "working") {
      // 두 손을 번갈아 키보드에 두드림
      leftArm.current.rotation.set(-1.15 + Math.sin(t * 16) * 0.1, 0, 0);
      rightArm.current.rotation.set(-1.15 + Math.sin(t * 16 + Math.PI) * 0.1, 0, 0);
      head.current.rotation.set(0.15 + Math.sin(t * 4) * 0.03, 0, 0);
    } else if (status === "waiting") {
      // 오른팔을 옆으로 들어 올려 흔들며 승인을 기다림 (z축으로 돌려야 손이 머리 밖, 어깨 위로 감)
      leftArm.current.rotation.set(-0.5, 0, 0);
      rightArm.current.rotation.set(0.2, 0, 2.4 + Math.sin(t * 7) * 0.3);
      head.current.rotation.set(-0.1, Math.sin(t * 1.5) * 0.1, 0);
    } else {
      // 손은 무릎에 두고 천천히 두리번거림
      leftArm.current.rotation.set(-0.5, 0, 0);
      rightArm.current.rotation.set(-0.5, 0, 0);
      head.current.rotation.set(0, Math.sin(t * 0.7) * 0.35, 0);
    }
  });

  return (
    <group>
      <group ref={body}>
        <mesh position={[0, 0.82, 0]} castShadow>
          <capsuleGeometry args={[0.25, 0.26, 8, 16]} />
          <meshStandardMaterial color={look.shirt} roughness={0.7} />
        </mesh>
        {[-0.12, 0.12].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.55, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.09, 0.26, 6, 12]} />
              <meshStandardMaterial color={PANTS} roughness={0.7} />
            </mesh>
            <mesh position={[x, 0.3, 0.38]} castShadow>
              <capsuleGeometry args={[0.085, 0.28, 6, 12]} />
              <meshStandardMaterial color={PANTS} roughness={0.7} />
            </mesh>
          </group>
        ))}
        <group ref={leftArm} position={[-0.31, 1.0, 0]}>
          <Arm color={look.shirt} />
        </group>
        <group ref={rightArm} position={[0.31, 1.0, 0]}>
          <Arm color={look.shirt} />
        </group>

        <group ref={head} position={[0, 1.38, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.34, 32, 32]} />
            <meshStandardMaterial color={SKIN} roughness={0.6} />
          </mesh>
          <Hair color={look.hair} hairStyle={hairStyle} />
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

// 승인 대기 느낌표: 자리 방향과 상관없이 화면에서 머리 왼쪽에 오도록 자리 회전을 되돌린 뒤 놓는다
// (위치 (-0.42, 0, 0.42)는 카메라에서 보면 똑바로 왼쪽이라 머리 위 이름표와 겹치지 않음)
function AlertMark({ seatRotation, phase }: { seatRotation: number; phase: number }) {
  const mark = useRef<Group>(null);

  useFrame(({ clock }) => {
    if (!mark.current) return;
    const t = clock.elapsedTime + phase;
    mark.current.position.y = 1.55 + Math.sin(t * 3) * 0.06;
    mark.current.rotation.y = t * 1.5;
  });

  return (
    <group rotation={[0, -seatRotation, 0]}>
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
    </group>
  );
}

// 팔: 어깨(원점)에서 아래로 늘어진 소매와 손
function Arm({ color }: { color: string }) {
  return (
    <>
      <mesh position={[0, -0.2, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.26, 6, 12]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.4, 0]}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial color={SKIN} roughness={0.6} />
      </mesh>
    </>
  );
}

// 머리카락: 윗머리(앞쪽을 살짝 들어 올린 반구) + 옆·뒤를 덮는 뒷머리, 자리마다 모양을 바꿈 (0 올림머리 · 1 양갈래 · 2 단발)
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
    </group>
  );
}
