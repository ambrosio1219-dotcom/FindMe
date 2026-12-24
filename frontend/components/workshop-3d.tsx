"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox, useCursor } from "@react-three/drei";

import { MEMBERS } from "@/components/lounge-members";
import { Chair, Desk, HOVER_OUTLINE, LabelTracker, Plant, SELECTED_OUTLINE, VIEW_OFFSET, Worker, fitView, type Look, type Vec3 } from "@/components/office-3d";
import { DESK, createRoomMotion, stepRoom, type RoomMap } from "@/components/office-motion";
import { ROOMS, SEATS, type Occupant, type WorkshopRoom } from "@/components/workshop-rooms";
import { ROLES } from "@/components/workshop-roles";

// [추가 12/23] 작업장 3D 장면 (components/workshop.tsx가 next/dynamic으로 브라우저에서만 불러옴). 예전 픽셀 그림(workshop-floor.tsx)을 대신함
// 캐릭터·책상·의자·화분·이름표 옮기기는 관리자 사무실(office-3d.tsx)과 같은 것을 쓰고, 방과 AI 로봇 얼굴만 여기서 만든다
// 네 방은 크기·가구·자리 5개가 모두 같고 바닥색만 다르다. 방을 누르면 그 방을 고르고, 고른 방은 바닥 둘레가 파랗게 보인다
// [수정 12/24] 크림색 조명과 벽을 라운지·홈페이지와 같은 중성색으로 바꿈

const HALF = 4.2; // 바닥 한 변의 절반
const GAP = 2.2; // 방 사이 간격
const CENTER = HALF + GAP / 2;
// 방 가운데 (ROOMS 순서). 카메라가 오른쪽 앞 위에서 비스듬히 보므로 화면에는 위 · 오른쪽 · 왼쪽 · 아래로 보인다
const ROOM_AT: Vec3[] = [
  [-CENTER, 0, -CENTER],
  [CENTER, 0, -CENTER],
  [-CENTER, 0, CENTER],
  [CENTER, 0, CENTER],
];
const WALL = 0.2;
const WALL_HEIGHT = 1.5; // 뒤쪽 방을 가리지 않을 만큼 낮게
const CLOSER = 1.07; // 벽이 관리자 사무실 가구보다 낮아서 그만큼 더 크게 봄
const LABEL_AT = 0.8; // 이름표 아래쪽 끝: 앉은 자리에서 카메라 쪽 바닥으로 이만큼 앞 (얼굴과 모니터를 가리지 않음)
const SIGN_AT = 3.1; // 방 이름 아래쪽 끝: 방 가운데에서 카메라 쪽 바닥으로 이만큼 앞

// 볼일이 없어서 걸어 다니지 않고 책상에 앉아 일한다
const WORKSHOP_MAP: RoomMap = {
  seats: SEATS,
  nodes: Object.fromEntries(SEATS.map(({ x, z }, seat): [string, [number, number]] => [`seat${seat}`, [x, z]])),
  links: [],
  errands: {},
  idle: DESK,
};
const WORKING = SEATS.map((_, seat) => ({ name: `seat ${seat}`, status: "working" as const }));

// 옷은 역할 색. 팀원은 lounge-members.ts의 머리, AI는 로봇 얼굴
const AI_LOOKS = new Map(
  ROLES.map(({ id, uniform }): [string, Look] => [id, { hair: "#cbd5e1", hairStyle: 2, shirt: uniform, hand: "#cbd5e1", headwear: <RobotHead color={uniform} /> }]),
);

function lookOf({ role, member }: Occupant): Look {
  const person = member && MEMBERS.find(({ id }) => id === member.member_id);
  return person ? { hair: person.hair, hairStyle: person.hairStyle, shirt: role.uniform } : AI_LOOKS.get(role.id)!;
}

export function Workshop3D({
  occupants,
  selectedId,
  onSelect,
  renderSign,
  renderLabel,
}: {
  occupants: Occupant[][]; // ROOMS 순서대로, 방마다 자리 5개에 앉은 사람
  selectedId: number | null;
  onSelect: (id: number) => void;
  renderSign: (room: WorkshopRoom) => ReactNode;
  renderLabel: (occupant: Occupant) => ReactNode;
}) {
  // 움직임 줄이기를 켠 사용자에게는 앉아서 일하는 자세로 멈춰 있는 장면을 보여 준다 (관리자 사무실과 같음)
  const [reduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const labelsRef = useRef<(HTMLDivElement | null)[]>([]);

  // 이름표 번호: 방마다 자리 5개씩, 그 뒤는 방 이름 4개
  const people = occupants.flat();
  const anchorOf = (index: number): Vec3 => {
    const isSign = index >= people.length;
    const [x, , z] = ROOM_AT[isSign ? index - people.length : Math.floor(index / SEATS.length)];
    if (isSign) return [x + SIGN_AT, 0, z + SIGN_AT];
    const seat = SEATS[index % SEATS.length];
    return [x + seat.x + LABEL_AT, 0, z + seat.z + LABEL_AT];
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* flat = 색을 눌러 어둡게 하는 톤 매핑을 끔 (밝은 색이 그대로 보이게) */}
      <Canvas
        orthographic
        flat
        shadows="percentage"
        dpr={[1, 2]}
        frameloop={reduceMotion ? "demand" : "always"}
        camera={{ position: [30, 27, 30], zoom: 20, near: 0.1, far: 200 }}
      >
        <ambientLight intensity={0.6} />
        <hemisphereLight args={["#ffffff", "#cbd5e1", 0.8]} />
        <directionalLight position={[-18, 12, 4]} intensity={0.4} color="#dbeafe" />
        <directionalLight
          position={[12, 26, 20]}
          intensity={2}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-16}
          shadow-camera-right={16}
          shadow-camera-top={16}
          shadow-camera-bottom={-16}
          shadow-camera-near={1}
          shadow-camera-far={70}
        />
        <WorkshopCamera />
        {ROOMS.map((room, index) => (
          <ProjectRoom
            key={room.id}
            room={room}
            position={ROOM_AT[index]}
            occupants={occupants[index]}
            selected={room.id === selectedId}
            onSelect={() => onSelect(room.id)}
          />
        ))}
        <LabelTracker labelsRef={labelsRef} count={people.length + ROOMS.length} anchorOf={anchorOf} spread />
      </Canvas>
      {[...people.map(renderLabel), ...ROOMS.map(renderSign)].map((label, index) => (
        <div key={index} ref={(element) => { labelsRef.current[index] = element; }} className="pointer-events-none invisible absolute top-0 left-0 z-10">
          {label}
        </div>
      ))}
    </div>
  );
}

// 네 방이 늘 다 화면에 들어오게 맞춘다 (창 크기가 바뀌면 다시 맞춤)
function WorkshopCamera() {
  const size = useThree((state) => state.size);
  const view = useMemo(() => fitView(ROOM_AT, size.width, size.height, [HALF, HALF]), [size.width, size.height]);

  useFrame(({ camera }) => {
    camera.position.copy(view.target).add(VIEW_OFFSET);
    camera.lookAt(view.target);
    camera.zoom = view.zoom * CLOSER;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(); // 같은 장면에서 LabelTracker가 바뀐 카메라로 이름표 위치를 계산하게
  });
  return null;
}

// 프로젝트실 하나: 바닥·벽·가구와 책상 5개. 어디를 눌러도 이 방을 고른다
function ProjectRoom({
  room,
  position,
  occupants,
  selected,
  onSelect,
}: {
  room: WorkshopRoom;
  position: Vec3;
  occupants: Occupant[];
  selected: boolean;
  onSelect: () => void;
}) {
  const [motion] = useState(() => createRoomMotion(`workshop ${room.id}`, WORKING, WORKSHOP_MAP));
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);

  useFrame(({ frameloop }, delta) => {
    if (frameloop !== "demand") stepRoom(motion, WORKING.map(({ status }) => status), delta);
  });

  return (
    <group
      position={position}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {(selected || hovered) && <Outline color={selected ? SELECTED_OUTLINE : HOVER_OUTLINE} />}
      <Furniture floor={room.floor} />
      {motion.actors.map((actor) => {
        const seat = SEATS[actor.index];
        const phase = actor.index * 1.7 + room.id * 0.9; // 방마다 숨쉬기·깜빡임이 똑같이 겹치지 않게
        return (
          <group key={actor.index}>
            <group position={[seat.x, 0, seat.z]} rotation={[0, seat.heading, 0]}>
              <Chair actor={actor} />
              <Desk actor={actor} working={false} phase={phase} />
            </group>
            <Worker actor={actor} waiting={false} look={lookOf(occupants[actor.index])} phase={phase} onClick={undefined} />
          </group>
        );
      })}
    </group>
  );
}

// 바닥보다 조금 넓고 낮게 깔아 바닥 둘레로만 비쳐 보이는 테두리
function Outline({ color }: { color: string }) {
  return (
    <RoundedBox args={[HALF * 2 + 0.6, 0.3, HALF * 2 + 0.6]} radius={0.12} smoothness={4} position={[0, -0.4, 0]}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
    </RoundedBox>
  );
}

function Furniture({ floor }: { floor: string }) {
  return (
    <>
      <RoundedBox args={[HALF * 2, 0.5, HALF * 2]} radius={0.2} smoothness={4} position={[0, -0.25, 0]} receiveShadow>
        <meshStandardMaterial color={floor} roughness={0.95} />
      </RoundedBox>
      <Wall position={[0, 0, -HALF + WALL / 2]} />
      <Wall position={[-HALF + WALL / 2, 0, 0]} turned />
      <Whiteboard position={[-1.6, 0, -HALF + WALL + 0.08]} />
      <Shelf position={[-HALF + WALL + 0.25, 0, -1.6]} />
      <Plant position={[-3.4, 0, -3.4]} />
      <Plant position={[-3.6, 0, 0]} />
      <Plant position={[0, 0, -3.6]} />
    </>
  );
}

// 뒤쪽·왼쪽 벽 (카메라 반대쪽이라 안을 가리지 않음). turned면 왼쪽 벽
function Wall({ position, turned = false }: { position: Vec3; turned?: boolean }) {
  return (
    <group position={position} rotation={[0, turned ? Math.PI / 2 : 0, 0]}>
      <RoundedBox args={[HALF * 2, WALL_HEIGHT, WALL]} radius={0.05} position={[0, WALL_HEIGHT / 2, 0]} receiveShadow>
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.18} roughness={0.95} />
      </RoundedBox>
      <mesh position={[turned ? -2.2 : 2.2, 0.9, WALL / 2 + 0.01]}>
        <boxGeometry args={[1.9, 0.75, 0.04]} />
        <meshStandardMaterial color="#bfdbfe" emissive="#93c5fd" emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
}

// 막대그래프가 그려진 화이트보드
function Whiteboard({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <RoundedBox args={[2.1, 1.15, 0.08]} radius={0.04} position={[0, 1.05, 0]} castShadow>
        <meshStandardMaterial color="#ffffff" />
      </RoundedBox>
      {["#f59e0b", "#60a5fa", "#34d399", "#f472b6"].map((color, index) => (
        <mesh key={color} position={[-0.6 + index * 0.28, 0.75 + index * 0.06, 0.05]}>
          <boxGeometry args={[0.16, 0.3 + index * 0.12, 0.02]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      {[1.35, 1.2, 1.05].map((y) => (
        <mesh key={y} position={[0.68, y, 0.05]}>
          <boxGeometry args={[0.45, 0.05, 0.02]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      ))}
    </group>
  );
}

// 낮은 책장
function Shelf({ position }: { position: Vec3 }) {
  return (
    <group position={position} rotation={[0, Math.PI / 2, 0]}>
      <RoundedBox args={[2.1, 0.9, 0.5]} radius={0.04} position={[0, 0.45, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#e3c19a" roughness={0.85} />
      </RoundedBox>
      {["#f87171", "#60a5fa", "#fbbf24", "#34d399", "#a78bfa"].map((color, index) => (
        <mesh key={color} position={[-0.75 + index * 0.18, 1.08, 0]} castShadow>
          <boxGeometry args={[0.13, 0.36 + (index % 3) * 0.05, 0.3]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// AI 얼굴: 사람과 바로 구별되게 머리를 둥근 상자로 덮고 화면 얼굴과 안테나를 단 로봇 (머리 가운데가 원점, 앞 = +z)
function RobotHead({ color }: { color: string }) {
  return (
    <>
      <RoundedBox args={[0.84, 0.76, 0.78]} radius={0.16} castShadow>
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[0.64, 0.44, 0.06]} radius={0.03} position={[0, 0, 0.38]}>
        <meshStandardMaterial color="#1e293b" roughness={0.4} />
      </RoundedBox>
      {[-0.15, 0.15].map((x) => (
        <mesh key={x} position={[x, 0.05, 0.415]}>
          <boxGeometry args={[0.11, 0.13, 0.02]} />
          <meshStandardMaterial color="#67e8f9" emissive="#67e8f9" emissiveIntensity={0.7} />
        </mesh>
      ))}
      <mesh position={[0, -0.12, 0.415]}>
        <boxGeometry args={[0.2, 0.04, 0.02]} />
        <meshStandardMaterial color="#67e8f9" emissive="#67e8f9" emissiveIntensity={0.7} />
      </mesh>
      {[-0.45, 0.45].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.1, 20]} />
          <meshStandardMaterial color={color} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.2, 10]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
      <mesh position={[0, 0.59, 0]} castShadow>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
    </>
  );
}
