"use client";

import { AddressBook } from "@/components/address-book";
import { useUserStore } from "@/lib/user-store";

// [추가 12/22] 주소록 페이지: 관리자 메일함에서 "새 메일" 오른쪽 [주소록] 버튼을 누르면 옴
// 로그아웃 상태면 app/app-shell.tsx가 로그인 화면을 대신 보여줌 (/admin 아래 주소 모두)
export default function AddressBookPage() {
  const user = useUserStore((state) => state.user);
  return user?.is_admin ? (
    <AddressBook />
  ) : (
    <main className="flex flex-1 items-center justify-center bg-background p-6 font-sans">
      <p>관리자만 볼 수 있는 화면입니다.</p>
    </main>
  );
}
