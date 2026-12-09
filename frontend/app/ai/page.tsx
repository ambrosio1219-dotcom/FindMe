import { Chat } from "@/components/chat";

// 로그인한 사용자만 들어옴 (로그아웃 상태면 app/app-shell.tsx가 로그인 화면을 대신 보여줌)
export default function AiPage() {
  return <Chat />;
}
