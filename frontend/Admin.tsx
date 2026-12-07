import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const SETTINGS = [
  { name: "FindMe AI 운영", description: "사용자의 질문을 받을지 정합니다." },
  { name: "회원가입 허용", description: "새 사용자가 가입할 수 있게 합니다." },
  { name: "점검 모드", description: "관리자 외에는 접속을 막습니다." },
];

// 관리자 화면: 메인 페이지와 같은 5:1 격자. 화면만 있고 기능은 아직 없음 (입력·버튼 모두 비활성)
export function AdminPage({ email }: { email: string }) {
  return (
    <div className="grid flex-1 grid-cols-[5fr_1fr] grid-rows-[auto_1fr_auto] gap-4 bg-background p-4 font-sans">
      <header className="flex flex-col items-center justify-center gap-2 py-8">
        <h1 className="text-4xl font-extrabold">관리자</h1>
        <p className="text-sm text-muted-foreground">
          관리자만 설정할 수 있는 기능입니다. 아직 실제로 동작하지 않습니다.
        </p>
      </header>
      <aside className="flex flex-col justify-center gap-1 rounded-md border p-4 text-sm">
        <span className="text-muted-foreground">관리자 계정</span>
        <span className="font-medium break-all">{email}</span>
      </aside>

      <main className="grid content-start gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>사용자 관리</CardTitle>
            <CardDescription>가입한 사용자를 보고 새 사용자를 초대합니다.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              사용자 목록 (준비 중)
            </p>
            <div className="flex gap-2">
              <Input type="email" placeholder="초대할 이메일" aria-label="초대할 이메일" disabled />
              <Button disabled>초대</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>답변 규칙 관리</CardTitle>
            <CardDescription>수도 · 행성 순서 · 화폐 질문의 답을 추가하거나 고칩니다.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex gap-2">
              {["수도", "행성 순서", "화폐"].map((kind) => (
                <Button key={kind} variant="outline" size="sm" disabled>
                  {kind}
                </Button>
              ))}
            </div>
            <Input placeholder="질문 키워드 (예: 프랑스)" aria-label="질문 키워드" disabled />
            <Input placeholder="답변 (예: 파리)" aria-label="답변" disabled />
            <Button disabled>규칙 추가</Button>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>공지사항</CardTitle>
            <CardDescription>메인 페이지에 보여줄 공지를 작성합니다.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <textarea
              placeholder="공지 내용"
              aria-label="공지 내용"
              disabled
              className="min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Button className="self-end" disabled>
              게시
            </Button>
          </CardContent>
        </Card>
      </main>

      <aside className="flex flex-col gap-4 rounded-md border p-4">
        <h2 className="font-semibold">서비스 설정</h2>
        {SETTINGS.map((setting) => (
          <div key={setting.name} className="flex flex-col gap-2 border-t pt-4 text-sm">
            <span className="font-medium">{setting.name}</span>
            <span className="text-muted-foreground">{setting.description}</span>
            <Button variant="outline" size="sm" className="self-start" disabled>
              변경
            </Button>
          </div>
        ))}
      </aside>

      <footer className="col-span-2 flex flex-wrap items-center gap-3 rounded-md border p-4">
        <span className="mr-auto text-sm font-medium">위험 작업</span>
        <Button variant="destructive" disabled>
          모든 사용자 로그아웃
        </Button>
        <Button variant="destructive" disabled>
          답변 규칙 초기화
        </Button>
      </footer>
    </div>
  );
}
