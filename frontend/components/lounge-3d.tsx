"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import { FLOOR_HALF, LOUNGE_MAP, MEMBER_CIRCLE, MEMBER_MAP, MEMBER_SEATS, ROLE_SEATS } from "@/components/lounge-map";
import { MEMBERS } from "@/components/lounge-members";
import { LABEL_HEIGHT, LabelTracker, Plant, SELECTED_OUTLINE, STAND_RISE, VIEW_OFFSET, Worker, fitView, type Look, type Vec3 } from "@/components/office-3d";
import { createRoomMotion, standing, stepRoom, type RoomMotion } from "@/components/office-motion";
import { ROLES, type Headwear, type Role, type RoleId } from "@/components/workshop-roles";
import type { PresentMember } from "@/lib/presence-store";

// [추가 12/22] 라운지 3D 장면 (components/lounge.tsx가 next/dynamic으로 브라우저에서만 불러옴)
// 캐릭터 도형·이름표 옮기기는 관리자 사무실(office-3d.tsx)과 같은 것을 쓰고, 넓은 방·가구·머리 장식만 여기서 만든다
// 어디에 앉고 어디로 걷는지는 lounge-map.ts, 역할 캐릭터는 workshop-roles.ts, 팀원 모습은 lounge-members.ts
// [수정 12/24] 캐릭터는 역할 6명이고, 팀원은 들어와 있는 동안만 한가운데 카펫에 나타난다
// [수정 12/24] 바닥·벽을 홈페이지 회색 면(muted)과 가까운 중성색으로 바꾸고, 고른 역할은 카펫 둘레가 목록의 테두리와 같은 파랑으로 보인다

const HAT_ROOM = 0.42; // 모자를 쓴 만큼 이름표를 올림
const WALL = 0.2;
const WALL_HEIGHT = 2.2;
const [HALF_X, HALF_Z] = FLOOR_HALF;
const MEMBER_SHIRT = "#34d399";
const ROLE_LOOKS: Look[] = ROLES.map(({ hair, hairStyle, shirt, headwear, accent }) => ({
  hair,
  hairStyle,
  shirt,
  headwear: <HeadwearShape kind={headwear} color={accent} />,
}));
const MEMBER_LOOKS: Look[] = MEMBERS.map(({ hair, hairStyle }) => ({ hair, hairStyle, shirt: MEMBER_SHIRT }));

export function Lounge3D({
  members,
  selectedId,
  onSelect,
  renderRole,
  renderMember,
}: {
  members: PresentMember[]; // 지금 들어와 있는 팀원
  selectedId: RoleId | null; // 고른 역할
  onSelect: (role: Role) => void; // 역할 캐릭터를 누름
  renderRole: (role: Role) => ReactNode;
  renderMember: (member: PresentMember) => ReactNode;
}) {
  // 움직임 줄이기를 켠 사용자에게는 앉은 자세로 멈춰 있는 장면을 보여 준다 (관리자 사무실과 같음)
  const [reduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [roleMotion] = useState(() => createRoomMotion("lounge", ROLES.map(({ name }) => ({ name, status: "ready" })), LOUNGE_MAP));
  const [memberMotion] = useState(() => createRoomMotion("team", MEMBERS.map(({ id }) => ({ name: `member ${id}`, status: "ready" })), MEMBER_MAP));
  const labelsRef = useRef<(HTMLDivElement | null)[]>([]);
  // 이름표 번호: 역할 0~5, 그 뒤는 팀원 자리 순서대로
  const actors = [...roleMotion.actors, ...memberMotion.actors];
  const present = MEMBERS.map(({ id }) => members.find((member) => member.member_id === id));

  const anchorOf = (index: number): Vec3 => {
    const actor = actors[index];
    if (index >= ROLES.length && !present[index - ROLES.length]) return [0, -1000, 0]; // 없는 팀원이 남의 이름표를 밀지 않게
    return [actor.x, LABEL_HEIGHT + (index < ROLES.length ? HAT_ROOM : 0) + standing(actor) * STAND_RISE, actor.z];
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* flat = 색을 눌러 어둡게 하는 톤 매핑을 끔 (작업장과 같음) */}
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
        <LoungeCamera />
        <Motion motion={roleMotion} />
        <Motion motion={memberMotion} />
        <LoungeRoom selectedId={selectedId} />
        {ROLES.map((role, index) => (
          <Worker
            key={role.id}
            actor={roleMotion.actors[index]}
            waiting={false}
            look={ROLE_LOOKS[index]}
            phase={index * 1.7}
            onClick={() => onSelect(role)}
          />
        ))}
        {present.map((member, index) => member && (
          <Worker
            key={member.member_id}
            actor={memberMotion.actors[index]}
            waiting={false}
            look={MEMBER_LOOKS[index]}
            phase={index * 1.3}
            onClick={undefined}
          />
        ))}
        <LabelTracker labelsRef={labelsRef} count={actors.length} anchorOf={anchorOf} spread />
      </Canvas>
      {actors.map((_, index) => {
        const member = present[index - ROLES.length];
        if (index >= ROLES.length && !member) return null;
        return (
          <div key={index} ref={(element) => { labelsRef.current[index] = element; }} className="pointer-events-none invisible absolute top-0 left-0 z-10">
            {member ? renderMember(member) : renderRole(ROLES[index])}
          </div>
        );
      })}
    </div>
  );
}

// 캐릭터들을 한 장면만큼 움직임. 움직임 줄이기에서는 부르지 않아 처음 자세로 멈춰 있음
function Motion({ motion }: { motion: RoomMotion }) {
  useFrame(({ frameloop }, delta) => {
    if (frameloop !== "demand") stepRoom(motion, motion.actors.map((actor) => actor.status), delta);
  });
  return null;
}

// 라운지 전체가 늘 화면에 들어오게 맞춘다 (창 크기가 바뀌면 다시 맞춤)
function LoungeCamera() {
  const size = useThree((state) => state.size);
  const view = useMemo(() => fitView([[0, 0, 0]], size.width, size.height, FLOOR_HALF), [size.width, size.height]);

  useFrame(({ camera }) => {
    camera.position.copy(view.target).add(VIEW_OFFSET);
    camera.lookAt(view.target);
    camera.zoom = view.zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(); // 같은 장면에서 LabelTracker가 바뀐 카메라로 이름표 위치를 계산하게
  });
  return null;
}

// 바닥·벽·카펫과 공용 가구. 자리는 lounge-map.ts의 볼일 자리와 맞춰 둠
function LoungeRoom({ selectedId }: { selectedId: RoleId | null }) {
  return (
    <>
      <RoundedBox args={[HALF_X * 2, 0.5, HALF_Z * 2]} radius={0.2} smoothness={4} position={[0, -0.25, 0]} receiveShadow>
        <meshStandardMaterial color="#e6eaef" roughness={0.95} />
      </RoundedBox>
      <Wall length={HALF_X * 2} position={[0, 0, -HALF_Z + WALL / 2]} windows={[-3.4, 3.2]} />
      <Wall length={HALF_Z * 2} position={[-HALF_X + WALL / 2, 0, 0]} turned windows={[-4.6, 0, 4.6]} />

      {ROLE_SEATS.map(({ x, z }, index) => (
        <group key={ROLES[index].id}>
          <Carpet x={x} z={z} radius={1.35} color={ROLES[index].rug} selected={ROLES[index].id === selectedId} />
          <Pouf x={x} z={z} color={ROLES[index].shirt} />
        </group>
      ))}
      <Carpet x={MEMBER_CIRCLE.x} z={MEMBER_CIRCLE.z} radius={2.3} color="#a7f3d0" />
      <group position={[MEMBER_CIRCLE.x, 0, MEMBER_CIRCLE.z]}>
        <RoundTable radius={0.5} height={0.42} />
      </group>
      {MEMBER_SEATS.map((seat, index) => (
        <Pouf key={MEMBERS[index].id} x={seat.x} z={seat.z} color="#ffffff" />
      ))}

      <Cafe position={[6.4, 0, -7.75]} />
      <Bookshelf position={[-6.4, 0, -7.85]} />
      <Board position={[0, 0, -7.95]} />
      <Sofa position={[-11.05, 0, 0]} />
      <Plant position={[11, 0, -3.1]} />
      <Plant position={[11, 0, 3.1]} />
      <Plant position={[-11, 0, -7.5]} />
      <Plant position={[11, 0, -7.5]} />
      <Plant position={[-11, 0, 7.4]} />
    </>
  );
}

// selected면 조금 넓은 파란 판을 밑에 깔아 둘레로만 비쳐 보이게 한다
function Carpet({ x, z, radius, color, selected = false }: { x: number; z: number; radius: number; color: string; selected?: boolean }) {
  return (
    <>
      <mesh position={[x, 0.012, z]} receiveShadow>
        <cylinderGeometry args={[radius, radius, 0.024, 48]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
      {selected && (
        <mesh position={[x, 0.006, z]}>
          <cylinderGeometry args={[radius + 0.16, radius + 0.16, 0.012, 48]} />
          <meshStandardMaterial color={SELECTED_OUTLINE} emissive={SELECTED_OUTLINE} emissiveIntensity={0.4} />
        </mesh>
      )}
    </>
  );
}

function Pouf({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <mesh position={[x, 0.23, z]} castShadow receiveShadow>
      <cylinderGeometry args={[0.4, 0.42, 0.44, 28]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}

// 뒤쪽·왼쪽 벽 (카메라 반대쪽이라 안을 가리지 않음). turned면 왼쪽 벽. windows = 벽 가운데에서 창문까지의 거리
function Wall({ length, position, windows, turned = false }: { length: number; position: Vec3; windows: number[]; turned?: boolean }) {
  return (
    <group position={position} rotation={[0, turned ? Math.PI / 2 : 0, 0]}>
      <mesh position={[0, WALL_HEIGHT / 2, 0]} receiveShadow>
        <boxGeometry args={[length, WALL_HEIGHT, WALL]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      {windows.map((x) => (
        <mesh key={x} position={[x, 1.35, WALL / 2 + 0.01]}>
          <boxGeometry args={[1.7, 1, 0.04]} />
          <meshStandardMaterial color="#bfdbfe" emissive="#93c5fd" emissiveIntensity={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function RoundTable({ radius, height }: { radius: number; height: number }) {
  return (
    <>
      <mesh position={[0, height, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, 0.06, 36]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.06, 0.16, height, 12]} />
        <meshStandardMaterial color="#d6c7b2" />
      </mesh>
      {[-0.18, 0.2].map((x) => (
        <mesh key={x} position={[x, height + 0.09, x * 0.6]} castShadow>
          <cylinderGeometry args={[0.06, 0.05, 0.12, 14]} />
          <meshStandardMaterial color="#fb923c" />
        </mesh>
      ))}
    </>
  );
}

// 카페 바: 커피 머신과 컵
function Cafe({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <RoundedBox args={[4.2, 0.95, 0.6]} radius={0.05} position={[0, 0.475, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#b98b62" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[4.35, 0.08, 0.7]} radius={0.03} position={[0, 0.98, 0]} castShadow>
        <meshStandardMaterial color="#fff7ed" />
      </RoundedBox>
      <RoundedBox args={[0.7, 0.55, 0.4]} radius={0.05} position={[-1.2, 1.3, -0.05]} castShadow>
        <meshStandardMaterial color="#475569" roughness={0.4} />
      </RoundedBox>
      {[-0.2, 0.15, 0.5].map((x) => (
        <mesh key={x} position={[x, 1.09, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.065, 0.15, 14]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      <mesh position={[1.4, 1.14, 0]} castShadow>
        <sphereGeometry args={[0.2, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#fbbf24" />
      </mesh>
    </group>
  );
}

const BOOK_COLORS = ["#f87171", "#60a5fa", "#fbbf24", "#34d399", "#a78bfa", "#fb923c", "#94a3b8"];

function Bookshelf({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <RoundedBox args={[3.2, 1.9, 0.3]} radius={0.04} position={[0, 0.95, -0.08]} castShadow receiveShadow>
        <meshStandardMaterial color="#c9a27a" roughness={0.85} />
      </RoundedBox>
      {[0.3, 0.88, 1.46].map((y, row) =>
        Array.from({ length: 9 }, (_, index) => (
          <mesh key={`${y}-${index}`} position={[-1.32 + index * 0.33, y + 0.02, 0.1]}>
            <boxGeometry args={[0.2, 0.32 + ((index + row) % 3) * 0.05, 0.1]} />
            <meshStandardMaterial color={BOOK_COLORS[(index * 2 + row) % BOOK_COLORS.length]} roughness={0.9} />
          </mesh>
        )),
      )}
    </group>
  );
}

// 게시판: 메모지가 붙은 판
function Board({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <RoundedBox args={[2.8, 1.35, 0.1]} radius={0.04} position={[0, 1.4, 0]} castShadow>
        <meshStandardMaterial color="#ffffff" />
      </RoundedBox>
      {BOOK_COLORS.slice(0, 6).map((color, index) => (
        <mesh key={color} position={[-0.95 + (index % 3) * 0.95, 1.7 - Math.floor(index / 3) * 0.55, 0.06]}>
          <boxGeometry args={[0.5, 0.36, 0.02]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function Sofa({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <RoundedBox args={[0.9, 0.42, 3.6]} radius={0.15} position={[0, 0.3, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#e8a87c" roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.25, 0.65, 3.6]} radius={0.12} position={[-0.37, 0.65, 0]} castShadow>
        <meshStandardMaterial color="#e8a87c" roughness={0.9} />
      </RoundedBox>
    </group>
  );
}

// 역할별 머리 장식 (머리 가운데가 원점, 앞 = +z)
function HeadwearShape({ kind, color }: { kind: Headwear; color: string }) {
  const main = <meshStandardMaterial color={color} roughness={0.75} />;

  switch (kind) {
    case "helmet": // 아키텍트: 챙과 가운데 줄이 있는 안전모
      return (
        <group position={[0, 0.16, -0.02]}>
          <mesh castShadow>
            <sphereGeometry args={[0.44, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            {main}
          </mesh>
          <mesh position={[0, 0.01, 0.06]} castShadow>
            <cylinderGeometry args={[0.52, 0.52, 0.05, 28]} />
            {main}
          </mesh>
          <mesh position={[0, 0.2, 0]} castShadow>
            <boxGeometry args={[0.1, 0.54, 0.62]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </group>
      );
    case "wizard": // 디벨로퍼: 챙 넓은 고깔모자
      return (
        <group position={[0, 0.24, -0.03]} rotation={[-0.12, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.52, 0.54, 0.04, 28]} />
            {main}
          </mesh>
          <mesh position={[0, 0.34, 0]} castShadow>
            <coneGeometry args={[0.31, 0.68, 24]} />
            {main}
          </mesh>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.31, 0.33, 0.08, 24]} />
            <meshStandardMaterial color="#fde68a" />
          </mesh>
        </group>
      );
    case "nightcap": // 데브옵스: 구름 같은 털과 방울이 달린 모자
      return (
        <group position={[0, 0.2, -0.02]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.35, 0.07, 12, 28]} />
            <meshStandardMaterial color="#ffffff" roughness={1} />
          </mesh>
          <mesh position={[0.1, 0.26, 0]} rotation={[0, 0, -0.45]} castShadow>
            <coneGeometry args={[0.34, 0.62, 24]} />
            {main}
          </mesh>
          <mesh position={[0.26, 0.54, 0]} castShadow>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={1} />
          </mesh>
        </group>
      );
    case "scholar": // DBA: 학사모와 술
      return (
        <group position={[0, 0.3, -0.02]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.3, 0.34, 0.16, 24]} />
            {main}
          </mesh>
          <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <boxGeometry args={[0.72, 0.05, 0.72]} />
            {main}
          </mesh>
          <mesh position={[0.36, 0, 0.16]}>
            <cylinderGeometry args={[0.03, 0.045, 0.24, 10]} />
            <meshStandardMaterial color="#fde047" />
          </mesh>
        </group>
      );
    case "star": // 퍼블리셔: 반짝이는 별 (납작한 팔면체 두 개를 겹침)
      return (
        <group position={[0.2, 0.42, 0.14]} rotation={[-0.3, Math.PI / 8, 0]}>
          {[0, Math.PI / 4].map((turn, index) => (
            <mesh key={turn} rotation={[0, 0, turn]} scale={index === 0 ? [0.24, 0.24, 0.09] : [0.15, 0.15, 0.08]} castShadow>
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.5} />
            </mesh>
          ))}
        </group>
      );
    case "headphones": // 오퍼레이터: 헤드폰
      return (
        <group>
          <mesh castShadow>
            <torusGeometry args={[0.42, 0.045, 10, 28, Math.PI]} />
            {main}
          </mesh>
          {[-0.4, 0.4].map((x) => (
            <mesh key={x} position={[x, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.14, 0.14, 0.12, 20]} />
              {main}
            </mesh>
          ))}
        </group>
      );
  }
}
