"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import { CIRCLES, FLOOR_HALF, LOUNGE_MAP, LOUNGE_SEATS, TABLE } from "@/components/lounge-map";
import { MEMBERS, TEAMS, type Headwear, type LoungeMember } from "@/components/lounge-members";
import { LABEL_HEIGHT, LabelTracker, Plant, STAND_RISE, VIEW_OFFSET, Worker, fitView, type Look, type Vec3 } from "@/components/office-3d";
import { createRoomMotion, standing, stepRoom } from "@/components/office-motion";

// [추가 12/22] 일반 사용자 라운지 3D 장면 (components/lounge.tsx가 next/dynamic으로 브라우저에서만 불러옴)
// 캐릭터 도형·이름표 옮기기는 관리자 사무실(office-3d.tsx)과 같은 것을 쓰고, 넓은 방·가구·머리 장식만 여기서 만든다
// 어디에 앉고 어디로 걷는지는 lounge-map.ts, 누가 있는지는 lounge-members.ts

const HAT_ROOM = 0.42; // 모자를 쓴 만큼 이름표를 올림
const WALL = 0.2;
const WALL_HEIGHT = 2.2;
const [HALF_X, HALF_Z] = FLOOR_HALF;
const STATUSES = MEMBERS.map(() => "ready" as const);
const LOOKS: Look[] = MEMBERS.map(({ team, hair, hairStyle, headwear }) => ({
  hair,
  hairStyle,
  shirt: TEAMS[team].shirt,
  headwear: <HeadwearShape kind={headwear} color={TEAMS[team].accent} />,
}));

export function Lounge3D({
  onSelect,
  renderLabel,
}: {
  onSelect: (id: number) => void; // 캐릭터를 누름
  renderLabel: (member: LoungeMember) => ReactNode;
}) {
  // 움직임 줄이기를 켠 사용자에게는 앉은 자세로 멈춰 있는 장면을 보여 준다 (관리자 사무실과 같음)
  const [reduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [motion] = useState(() => createRoomMotion("lounge", MEMBERS.map(({ name }) => ({ name, status: "ready" })), LOUNGE_MAP));
  const labelsRef = useRef<(HTMLDivElement | null)[]>([]);

  const anchorOf = (index: number): Vec3 => {
    const actor = motion.actors[index];
    return [actor.x, LABEL_HEIGHT + HAT_ROOM + standing(actor) * STAND_RISE, actor.z];
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Canvas
        orthographic
        shadows="percentage"
        dpr={[1, 2]}
        frameloop={reduceMotion ? "demand" : "always"}
        camera={{ position: [30, 27, 30], zoom: 20, near: 0.1, far: 200 }}
      >
        <ambientLight intensity={0.5} />
        <hemisphereLight args={["#ffffff", "#cbd5e1", 0.7]} />
        <directionalLight position={[-18, 12, 4]} intensity={0.4} color="#dbeafe" />
        <directionalLight
          position={[12, 26, 20]}
          intensity={2.2}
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
        <Motion motion={motion} />
        <LoungeRoom />
        {motion.actors.map((actor) => {
          const member = MEMBERS[actor.index];
          return (
            <Worker
              key={member.id}
              actor={actor}
              waiting={false}
              look={LOOKS[actor.index]}
              phase={actor.index * 1.7}
              onClick={() => onSelect(member.id)}
            />
          );
        })}
        <LabelTracker labelsRef={labelsRef} count={motion.actors.length} anchorOf={anchorOf} spread />
      </Canvas>
      {MEMBERS.map((member, index) => (
        <div key={member.id} ref={(element) => { labelsRef.current[index] = element; }} className="pointer-events-none invisible absolute top-0 left-0 z-10">
          {renderLabel(member)}
        </div>
      ))}
    </div>
  );
}

// 18명을 한 장면만큼 움직임. 움직임 줄이기에서는 부르지 않아 처음 자세로 멈춰 있음
function Motion({ motion }: { motion: ReturnType<typeof createRoomMotion> }) {
  useFrame(({ frameloop }, delta) => {
    if (frameloop !== "demand") stepRoom(motion, STATUSES, delta);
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

// 바닥·벽·팀 카펫과 공용 가구. 자리는 lounge-map.ts의 볼일 자리와 맞춰 둠
function LoungeRoom() {
  return (
    <>
      <RoundedBox args={[HALF_X * 2, 0.5, HALF_Z * 2]} radius={0.2} smoothness={4} position={[0, -0.25, 0]} receiveShadow>
        <meshStandardMaterial color="#f1e7da" roughness={0.95} />
      </RoundedBox>
      <Wall length={HALF_X * 2} position={[0, 0, -HALF_Z + WALL / 2]} windows={[-3.4, 3.2]} />
      <Wall length={HALF_Z * 2} position={[-HALF_X + WALL / 2, 0, 0]} turned windows={[-4.6, 0, 4.6]} />

      {CIRCLES.map(({ team, x, z }) => (
        <group key={team} position={[x, 0, z]}>
          <mesh position={[0, 0.012, 0]} receiveShadow>
            <cylinderGeometry args={[2.3, 2.3, 0.024, 48]} />
            <meshStandardMaterial color={TEAMS[team].rug} roughness={1} />
          </mesh>
          <RoundTable radius={0.5} height={0.42} />
        </group>
      ))}
      {LOUNGE_SEATS.map((seat, index) => (
        <mesh key={MEMBERS[index].id} position={[seat.x, 0.23, seat.z]} castShadow receiveShadow>
          <cylinderGeometry args={[0.4, 0.42, 0.44, 28]} />
          <meshStandardMaterial color={TEAMS[MEMBERS[index].team].shirt} roughness={0.95} />
        </mesh>
      ))}

      <group position={[TABLE[0], 0, TABLE[1]]}>
        <RoundTable radius={0.55} height={0.98} />
      </group>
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

// 뒤쪽·왼쪽 벽 (카메라 반대쪽이라 안을 가리지 않음). turned면 왼쪽 벽. windows = 벽 가운데에서 창문까지의 거리
function Wall({ length, position, windows, turned = false }: { length: number; position: Vec3; windows: number[]; turned?: boolean }) {
  return (
    <group position={position} rotation={[0, turned ? Math.PI / 2 : 0, 0]}>
      <mesh position={[0, WALL_HEIGHT / 2, 0]} receiveShadow>
        <boxGeometry args={[length, WALL_HEIGHT, WALL]} />
        <meshStandardMaterial color="#faf5ee" roughness={0.95} />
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
    case "wizard": // 타로: 챙 넓은 고깔모자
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
    case "nightcap": // 꿈해몽: 옆으로 늘어진 수면 모자와 방울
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
    case "scholar": // 수비학: 학사모와 술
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
    case "star": // 별자리: 반짝이는 별 (납작한 팔면체 두 개를 겹침)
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
    case "headphones": // 성격유형: 이야기를 듣는 헤드폰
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
    case "heart": // 궁합: 하트 머리띠
      return (
        <group position={[0, 0.58, 0]} rotation={[0, Math.PI / 8, 0]}>
          {[-0.1, 0.1].map((x) => (
            <mesh key={x} position={[x, 0.07, 0]} castShadow>
              <sphereGeometry args={[0.135, 18, 18]} />
              <meshStandardMaterial color="#f43f5e" roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, -0.09, 0]} rotation={[Math.PI, 0, 0]} scale={[1, 1, 0.6]} castShadow>
            <coneGeometry args={[0.215, 0.27, 20]} />
            <meshStandardMaterial color="#f43f5e" roughness={0.5} />
          </mesh>
        </group>
      );
    case "gat": // 사주팔자: 갓
      return (
        <group position={[0, 0.27, -0.02]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.66, 0.66, 0.03, 36]} />
            <meshStandardMaterial color="#1f2937" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.3, 0.4, 24]} />
            <meshStandardMaterial color="#1f2937" roughness={0.6} />
          </mesh>
        </group>
      );
  }
}
