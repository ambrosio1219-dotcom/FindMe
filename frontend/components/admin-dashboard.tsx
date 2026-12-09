import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const SETTINGS = [
  { name: "FindMe AI 운영", description: "사용자의 질문을 받을지 정합니다." },
  { name: "회원가입 허용", description: "새 사용자가 가입할 수 있게 합니다." },
  { name: "점검 모드", description: "관리자 외에는 접속을 막습니다." },
];

const DANGER = [
  { action: "모든 사용자 로그아웃", description: "로그인한 모든 사용자의 세션을 끊습니다." },
  { action: "답변 규칙 초기화", description: "추가하거나 고친 답변 규칙을 처음 상태로 되돌립니다." },
];

// 관리자 화면: GitHub 설정 화면 배치. 왼쪽 관리자 계정 / 오른쪽 제목 · 안내 · 관리 카드 · 서비스 설정 · 위험 작업
// 화면만 있고 기능은 아직 없음 (입력·버튼 모두 비활성)
export function AdminDashboard({ email }: { email: string }) {
  return (
    <div className="mx-auto grid w-full max-w-[1280px] flex-1 content-start gap-6 px-4 py-8 font-sans md:grid-cols-[256px_minmax(0,1fr)] md:px-8">
      <aside className="flex items-center gap-3 self-start">
        <Avatar size="lg">
          <AvatarFallback className="border bg-background font-semibold text-foreground">
            {email.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 text-sm">
          <p className="truncate font-semibold">{email}</p>
          <p className="text-muted-foreground">관리자 계정</p>
        </div>
      </aside>

      <main className="flex min-w-0 flex-col gap-8">
        <header className="flex flex-col gap-4">
          <h1 className="border-b pb-2 text-2xl">관리자</h1>
          {/* GitHub 안내 상자(flash)처럼 옅은 파랑 */}
          <p className="rounded-md border border-info-border bg-info px-4 py-3 text-sm">
            관리자만 설정할 수 있는 기능입니다. 아직 실제로 동작하지 않습니다.
          </p>
        </header>

        <div className="grid gap-4 lg:grid-cols-2">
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

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>공지사항</CardTitle>
              <CardDescription>메인 페이지에 보여줄 공지를 작성합니다.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Textarea placeholder="공지 내용" aria-label="공지 내용" disabled className="min-h-24" />
              <Button className="self-end" disabled>
                게시
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* GitHub 설정 목록처럼 한 줄에 이름 · 설명(왼쪽) + 버튼(오른쪽) */}
        <section aria-labelledby="settings-title" className="flex flex-col gap-3">
          <h2 id="settings-title" className="border-b pb-2 text-xl">서비스 설정</h2>
          <div className="divide-y rounded-md border">
            {SETTINGS.map((setting) => (
              <div key={setting.name} className="flex items-center gap-4 p-4 text-sm">
                <div className="mr-auto">
                  <p className="font-semibold">{setting.name}</p>
                  <p className="text-muted-foreground">{setting.description}</p>
                </div>
                <Button variant="outline" size="sm" disabled>
                  변경
                </Button>
              </div>
            ))}
          </div>
        </section>

        {/* GitHub "Danger Zone"처럼 빨간 테두리 상자 */}
        <section aria-labelledby="danger-title" className="flex flex-col gap-3">
          <h2 id="danger-title" className="border-b pb-2 text-xl">위험 작업</h2>
          <div className="divide-y rounded-md border border-destructive">
            {DANGER.map((item) => (
              <div key={item.action} className="flex items-center gap-4 p-4 text-sm">
                <div className="mr-auto">
                  <p className="font-semibold">{item.action}</p>
                  <p className="text-muted-foreground">{item.description}</p>
                </div>
                <Button variant="outline" size="sm" className="text-destructive" disabled>
                  {item.action}
                </Button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
