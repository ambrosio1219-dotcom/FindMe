import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PersonaAdminLink } from "@/components/persona-admin-link";
import { SajuPersonas } from "@/components/saju-personas";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// [추가 12/14] 사주 페이지 (메뉴 줄 ⋮⋮⋮ 런처의 "사주" 타일로 들어옴)
// 지금은 생년월일·태어난 시각·성별·양력/음력을 입력하는 템플릿만 있음
// 사주 계산은 백엔드(FastAPI)에 사주 API가 생기면 lib/api.ts를 거쳐 연결할 자리 (프론트가 사주 서버를 직접 부르지 않음)
// [추가 12/21] 관리자에게만 오른쪽 위에 "페르소나 관리" 바로가기가 보임 (페르소나 관리 페이지에서 이 페이지로도 옴)
// [추가 12/21] 사주 카드 위에 관리자가 공개한 사주 페르소나를 보여 줌 (components/saju-personas.tsx)
export default function SajuPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <SajuPersonas />
      <Card className="mx-auto w-full max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Sparkles className="size-6 text-purple-600 dark:text-purple-400" aria-hidden="true" />
            사주
          </CardTitle>
          <CardDescription>태어난 날과 시각으로 사주를 봐요</CardDescription>
          <CardAction>
            <PersonaAdminLink />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="saju-birth-date">생년월일</Label>
            <Input id="saju-birth-date" type="date" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="saju-birth-time">태어난 시각</Label>
            <Input id="saju-birth-time" type="time" />
            <p className="text-xs text-muted-foreground">모르면 비워 두세요.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="saju-sex">성별</Label>
              <Select defaultValue="female">
                <SelectTrigger id="saju-sex" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">여성</SelectItem>
                  <SelectItem value="male">남성</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="saju-calendar">달력</Label>
              <Select defaultValue="solar">
                <SelectTrigger id="saju-calendar" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="solar">양력</SelectItem>
                  <SelectItem value="lunar">음력</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">사주 계산은 백엔드 사주 API를 만든 뒤 연결돼요.</p>
            <Button disabled>사주 보기</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
