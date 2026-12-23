import type { ReactNode } from "react";
import { cn } from "cn";

import { ROOMS, hairOf, roomMemberId } from "@/components/workshop-rooms";
import { stackOf, teamRoles, type Role } from "@/components/workshop-stacks";
import type { PresentMember } from "@/lib/presence-store";

// [추가 12/23] 작업장 도면 (components/workshop.tsx). 바닥·가구·책상·사람 그림은 교수님 classroom/floor.tsx·office-avatar.tsx(8bc8be9)의 픽셀 그림
// [교수님 코드와 다른 곳] 가운데가 내 자리이고 회의실은 위로 옮김, 방마다 사람 1명 + 그 사람의 스택에 맞는 AI 3명, 자리 이동 없음,
//   우리 규칙대로 CSS 파일과 인라인 스타일 없이 SVG 좌표로만 그림
// 팀원이 작업장에 들어오면 그 방에 캐릭터와 AI가 나타나고, 나가면 빈 책상만 남는다
// 화면 읽기 프로그램에는 옆 목록(workshop.tsx)이 같은 내용을 알려 주므로 그림 전체를 숨긴다

const ROOM_AT = [[17, 10], [426, 10], [17, 151], [426, 151]]; // ROOMS 순서대로 방의 왼쪽 위
const SEAT_AT = [[60, 45], [133, 45], [60, 99], [133, 99]]; // 방 안의 책상 가운데. 첫 자리가 팀원, 나머지는 AI
const MY_AI_AT = [[280, 220], [360, 220], [320, 267]]; // 가운데 내 자리 아래 AI 3명

export function WorkshopFloor({
  me,
  members,
  selectedId,
  onSelect,
}: {
  me: PresentMember;
  members: PresentMember[]; // 지금 작업장에 있는 팀원
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 640 360" shapeRendering="crispEdges" className="block w-full min-w-[960px]">
      <Shapes />
      <rect width="640" height="360" fill="#865d48" rx="6" />
      <rect x="2" y="2" width="636" height="352" fill="#ffe5bb" rx="5" />
      <rect x="8" y="8" width="624" height="340" fill="url(#workshop-wood)" />

      {ROOMS.map((room, index) => {
        const [x, y] = ROOM_AT[index];
        const left = index % 2 === 0;
        const member = members.find(({ member_id }) => member_id === roomMemberId(room, me.member_id));
        return (
          <g key={room.id} transform={`translate(${x} ${y})`} className="cursor-pointer" onClick={() => onSelect(room.id)}>
            <rect width="198" height="135" fill="#ad7656" />
            <rect width="198" height="130" fill="#fff1d4" />
            <rect x="4" y="5" width="190" height="121" fill={room.floor} />
            <rect x="4" y="5" width="190" height="121" fill="url(#workshop-tile)" />
            <path d="M4 5h190v8H4z" fill="#7a503d" opacity=".17" />
            <use href="#workshop-window" x="142" y="1" />
            <use href="#workshop-window" x="21" y="1" />
            <use href="#workshop-shelf" x={left ? 4 : 176} y="68" />
            <Plant x={left ? 15 : 183} y={30} />
            <rect x={left ? 193 : 0} y="57" width="6" height="30" fill="#edbd83" />
            {room.id === selectedId && <rect x="1" y="1" width="196" height="128" fill="none" stroke="#0969da" strokeWidth="3" />}
            <Sign x={99} y={10}>{room.name}</Sign>
            {member?.stack ? (
              <>
                <MemberStation x={SEAT_AT[0][0]} y={SEAT_AT[0][1]} member={member} flip={!left} />
                {teamRoles(member.stack).ai.map((role, seat) => (
                  <AiStation key={role.code} x={SEAT_AT[seat + 1][0]} y={SEAT_AT[seat + 1][1]} role={role} />
                ))}
              </>
            ) : (
              SEAT_AT.map(([seatX, seatY]) => (
                <g key={`${seatX}-${seatY}`} transform={`translate(${seatX} ${seatY})`} opacity=".55">
                  <Desk />
                </g>
              ))
            )}
          </g>
        );
      })}

      <MeetingRoom />
      <MyRoom me={me} />

      <use href="#workshop-couch" x="54" y="311" />
      <use href="#workshop-couch" x="528" y="311" />
      {[30, 135, 505, 609].map((x) => (
        <Plant key={x} x={x} y={318} />
      ))}
      <Sign x={320} y={324}>공용 로비</Sign>
      <path d="M282 348h76v11h-76z" fill="#674d47" />
      <path d="M287 348h66v7h-66z" fill="#b48a63" />
    </svg>
  );
}

// 가운데 내 자리: 나는 조금 크게, 아래에 내 스택을 뺀 나머지 역할의 AI 3명
function MyRoom({ me }: { me: PresentMember }) {
  if (!me.stack) return null; // 스택 없이는 작업장 화면이 열리지 않음 (workshop.tsx)
  const { mine, ai } = teamRoles(me.stack);
  return (
    <g>
      <rect x="235" y="112" width="170" height="194" fill="#875e43" />
      <rect x="235" y="110" width="170" height="191" fill="#fff0cf" />
      <rect x="239" y="115" width="162" height="182" fill="#78a497" />
      <rect x="239" y="115" width="162" height="182" fill="url(#workshop-tile)" />
      <path fill="#20574e" d="M265 114h110v16H265z" />
      <use href="#workshop-shelf" x="240" y="115" />
      <use href="#workshop-shelf" x="382" y="115" />
      <Plant x={254} y={284} />
      <Plant x={386} y={284} />
      <Sign x={320} y={116}>내 자리</Sign>
      <g transform="translate(320 164) scale(1.4)">
        <Desk />
        <Person hair={hairOf(me.member_id)} shirt={mine.shirt} />
      </g>
      <Label x={320} y={176} className="border-emerald-700 bg-emerald-50 text-emerald-950">
        <span className="block text-[7.5px]">{me.name} (나) · {mine.code}</span>
        <span className="block font-medium">{mine.label} · {stackOf(me.stack).name}</span>
      </Label>
      {ai.map((role, seat) => (
        <AiStation key={role.code} x={MY_AI_AT[seat][0]} y={MY_AI_AT[seat][1]} role={role} />
      ))}
    </g>
  );
}

function MeetingRoom() {
  return (
    <g>
      <rect x="235" y="12" width="170" height="84" fill="#73556d" />
      <rect x="235" y="10" width="170" height="82" fill="#f6d699" />
      <rect x="239" y="14" width="162" height="74" fill="#b195b4" />
      <rect x="246" y="20" width="148" height="62" fill="#a481a6" />
      {[285, 320, 355].flatMap((x) =>
        [36, 70].map((y) => (
          <rect key={`${x}-${y}`} x={x - 8} y={y - 5} width="16" height="13" rx="3" fill="#523c5e" stroke="#765184" strokeWidth="2" />
        )),
      )}
      <ellipse cx="320" cy="60" rx="54" ry="16" fill="#875434" />
      <ellipse cx="320" cy="57" rx="54" ry="16" fill="#ffe6bb" stroke="#aa7850" strokeWidth="2" />
      <Plant x={320} y={55} />
      <Sign x={320} y={15}>회의실</Sign>
    </g>
  );
}

// 책상 하나와 앉은 팀원
function MemberStation({ x, y, member, flip }: { x: number; y: number; member: PresentMember; flip: boolean }) {
  if (!member.stack) return null;
  const { mine } = teamRoles(member.stack);
  return (
    <g transform={`translate(${x} ${y})`}>
      <Desk />
      <Person hair={hairOf(member.member_id)} shirt={mine.shirt} flip={flip} />
      <Label x={0} y={9} className="border-amber-900/40 bg-amber-50 text-stone-900">
        <span className="block">{member.name} · {mine.code}</span>
        <span className="block font-medium">{mine.label}</span>
      </Label>
    </g>
  );
}

function AiStation({ x, y, role }: { x: number; y: number; role: Role }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <Desk />
      <Robot shirt={role.shirt} />
      <Label x={0} y={9} className="border-slate-500/50 bg-slate-100 text-slate-900">
        <span className="block">AI · {role.code}</span>
        <span className="block font-medium">{role.label}</span>
      </Label>
    </g>
  );
}

// 글자 길이에 맞춰 폭이 정해지게 HTML로 그림 (x = 가운데, y = 위쪽)
function Label({ x, y, className, children }: { x: number; y: number; className: string; children: ReactNode }) {
  return (
    <foreignObject x={x - 50} y={y} width="100" height="20">
      <div className="flex justify-center">
        <div className={cn("rounded-[2px] border-[0.5px] px-[3px] py-px text-center text-[6.5px] leading-[1.1] font-bold whitespace-nowrap", className)}>{children}</div>
      </div>
    </foreignObject>
  );
}

function Sign({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <foreignObject x={x - 60} y={y} width="120" height="16">
      <div className="flex justify-center">
        <div className="rounded-[2px] border border-[#594332] bg-[#304137] px-[5px] py-px text-[7.5px] leading-[1.2] font-bold whitespace-nowrap text-[#fff5d9]">
          {children}
        </div>
      </div>
    </foreignObject>
  );
}

function Desk() {
  return (
    <g transform="translate(-26 -12.5) scale(1.04)">
      <path d="M0 5h50v16h-3v3h-5v-3H8v3H3v-3H0z" fill="#60433b" />
      <path d="M1 6h48v13H1z" fill="#b77043" />
      <path d="M1 6h48v10H1z" fill="#f8bd78" />
      <path d="M3 7h44M3 15h44" stroke="#ffe3a9" />
      <path d="M6 0h15v11H6zm5 11h5v2h-5z" fill="#283847" />
      <path d="M7 1h13v8H7z" fill="#44748b" />
      <path d="M8 3h6m-6 2h9m-9 2h4" stroke="#97e0d9" />
      <path d="M37 9h5v5h-5z" fill="#fff4cb" />
    </g>
  );
}

// 책상 앞에 앉은 몸 (사람과 AI가 같이 씀)
function Body({ shirt }: { shirt: string }) {
  return (
    <>
      <ellipse cx="10" cy="26" rx="8" ry="1.6" fill="#311c26" opacity=".32" />
      <path fill="#231e30" d="M6 16h9v2h2v5h-2v3h-4v-3H9v3H5v-3H4v-5h2z" />
      <path fill="#5d5b76" d="M7 21h7v3h-2v-2H9v2H7z" />
      <path fill={shirt} d="M7 16h7v2h2v3h-2v1H7v-2H5v-2h2z" />
      <path fill="#fff" opacity=".5" d="M7 17h2v1H7zm-2 1h1v2H5z" />
    </>
  );
}

function Person({ hair, shirt, flip = false }: { hair: string; shirt: string; flip?: boolean }) {
  return (
    <g transform="translate(-3.5 -21) scale(1.05)">
      <g transform={flip ? "translate(20 0) scale(-1 1)" : undefined}>
        <Body shirt={shirt} />
        <path fill="#ffc499" d="M5 20h2v2H5zm9 1h2v1h-2z" />
        <path fill="#231e30" d="M6 3h8v1h2v2h2v7h-1v2h-2v2H8v-1H5v-2H3V6h1V5h2z" />
        <path fill="#d88864" d="M5 11h12v3h-2v2H9v-1H6v-1H5z" />
        <path fill="#ffdaa8" d="M7 7h9v2h1v4h-1v1h-2v1H9v-1H7v-2H5v-1h2z" />
        <path fill={hair} d="M6 4h8v1h2v2h1v2h-3V8h-2V7h-1v2H9v1H7v3H6v-3H4V7h1V5h1z" />
        <path opacity=".24" fill="white" d="M6 6h2V5h4v1H9v1H6z" />
        <path fill="#251e30" d="M9 10h1v2H9zm6 0h1v2h-1z" />
        <path fill="#d7806d" d="M8 12h2v1H8zm4 1h2v1h-2z" />
      </g>
    </g>
  );
}

// AI 캐릭터: 사람과 바로 구별되게 안테나와 화면 얼굴을 단 로봇
function Robot({ shirt }: { shirt: string }) {
  return (
    <g transform="translate(-3.5 -21) scale(1.05)">
      <Body shirt={shirt} />
      <path fill="#231e30" d="M9 1h3v3h4v1h2v3h1v5h-1v3H3v-3H2V8h1V5h2V4h4z" />
      <path fill={shirt} d="M10 2h1v2h-1zM3 9h1v3H3zm14 0h1v3h-1z" />
      <path fill="#cbd5e1" d="M5 5h11v1h1v9H4V6h1z" />
      <path fill="#f8fafc" d="M5 6h10v1H5z" />
      <path fill="#1e293b" d="M6 8h9v5H6z" />
      <path fill="#67e8f9" d="M7 9h2v2H7zm5 0h2v2h-2zm-3 3h3v1H9z" />
    </g>
  );
}

function Plant({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="#5b4439" d="M-6 1h12v8H4v2h-8V9h-2z" />
      <path fill="#fbdfb4" d="M-5 1h9v7H2v2h-5V8h-2z" />
      <path fill="#385435" d="M-9-7h5v-5h6v3h6v7H5v5H-6v-5h-3z" />
      <path fill="#639a47" d="M-8-6h5v-5h4v6h3v-3h3v5H2v4h-6v-4h-4z" />
      <path fill="#b8d56c" d="M-6-6h3v2h-3zm4-4h2v5h-2zm5 4h3v2H3z" />
    </g>
  );
}

// 여러 번 쓰는 무늬와 가구
function Shapes() {
  return (
    <defs>
      <pattern id="workshop-wood" width="64" height="16" patternUnits="userSpaceOnUse">
        <rect width="64" height="16" fill="#edbd83" />
        <path d="M0 0h64M0 8h64M14 0v8m33 0v8" stroke="#d9a570" />
        <path d="M2 2h10m8 3h18m4 7h16M4 10h23" stroke="#f6ce94" />
      </pattern>
      <pattern id="workshop-tile" width="12" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 12V0h12" stroke="#fff" opacity=".34" fill="none" />
      </pattern>
      <g id="workshop-window">
        <rect width="36" height="14" fill="#805b49" />
        <rect x="1" y="1" width="34" height="11" fill="#81cada" />
        <path d="M2 11l9-10h7L9 11zm20 0 9-10h3l-9 10z" fill="#cfedec" />
        <path d="M17 1h2v11h-2zM-1 12h38v2H-1z" fill="#fff2cf" />
      </g>
      <g id="workshop-shelf">
        <rect width="18" height="35" fill="#694733" />
        {[2, 12, 22].map((y) => (
          <g key={y} transform={`translate(2 ${y})`}>
            <path d="M0 0h14v8H0z" fill="#47333b" />
            <path d="M1 2h3v6H1zm8-1h2v7H9z" fill="#e1a54b" />
            <path d="M5 0h3v8H5zm7 3h2v5h-2z" fill="#80b6ad" />
            <path d="M-1 8h16v2H-1z" fill="#cd8653" />
          </g>
        ))}
      </g>
      <g id="workshop-couch">
        <path fill="#624838" d="M0 0h58v21H0z" />
        <path fill="#426577" d="M1 1h56v17H1z" />
        <path fill="#769da6" d="M2 2h54v5H2zM6 9h22v6H6zm24 0h21v6H30z" />
        <path fill="#f5d29d" d="M8 4h7v7H8zm35 0h7v7h-7z" />
      </g>
    </defs>
  );
}
