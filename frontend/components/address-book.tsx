"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookUser, ChevronLeft } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";

// [추가 12/22] 주소록 관리 페이지 (app/admin/address-book/page.tsx). 교수님 프롬프트: 메일쓰기 오른쪽 [주소록] → users 테이블에 등록된 회원목록
// 데이터는 백엔드 GET /users(Supabase users 표, 관리자만)만 거친다. 지금은 보기만 한다 (추가·수정·삭제 없음)

// 응답 모양: backend/spokes/admin/user/use_cases/dtos/user_dto.py와 필드명 같음
type AddressBookUser = { id: number; name: string; email: string; team: string; role: string };
type AddressBookResponse = { users: AddressBookUser[] };

export function AddressBook() {
  const [loadKey, setLoadKey] = useState(0);
  const [users, setUsers] = useState<AddressBookUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api<AddressBookResponse>("/users")
      .then((data) => {
        if (active) setUsers(data.users);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "요청을 처리하지 못했습니다.");
      });
    return () => {
      active = false;
    };
  }, [loadKey]);

  return (
    <main className="flex-1 bg-muted/70 p-3 font-sans md:p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <header className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/admin?view=mail" aria-label="메일함으로 돌아가기">
              <ChevronLeft aria-hidden="true" />
            </Link>
          </Button>
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold">
              <BookUser className="size-6 text-link" aria-hidden="true" />
              주소록
            </h1>
            <p className="text-sm text-muted-foreground">
              {users ? `등록된 회원 ${users.length}명` : "등록된 회원의 이름·이메일·팀·역할을 봐요"}
            </p>
          </div>
        </header>

        {error ? (
          <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border bg-background p-6 text-center">
            <p>{error}</p>
            <Button
              variant="outline"
              onClick={() => {
                setError(null);
                setLoadKey((key) => key + 1);
              }}
            >
              다시 시도
            </Button>
          </div>
        ) : users === null ? (
          <p role="status" className="rounded-2xl border bg-background p-6 text-center text-muted-foreground">
            주소록을 불러오는 중…
          </p>
        ) : users.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-background p-6 text-center text-muted-foreground">아직 등록된 회원이 없어요.</p>
        ) : (
          <div className="rounded-2xl border bg-background p-2 shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14 text-right">번호</TableHead>
                  <TableHead>이름</TableHead>
                  <TableHead>이메일</TableHead>
                  <TableHead>팀</TableHead>
                  <TableHead>역할</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="text-right text-muted-foreground tabular-nums">{user.id}</TableCell>
                    <TableCell className="font-semibold">{user.name}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{user.team}</Badge>
                    </TableCell>
                    <TableCell>{user.role}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </main>
  );
}
