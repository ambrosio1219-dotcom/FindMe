"use client";

import { useState } from "react";
import type { SubmitEvent } from "react";

import { api, type User } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

// [추가 12/23] 최초 로그인 (components/login-screen.tsx): 등록된 이메일로 6자리 코드를 받아 비밀번호 없이 들어옴
// 팀원은 이렇게 처음 들어와 라운지에서 Google 계정을 연결하고, 그다음부터 "Google로 로그인"을 씀 (연결한 뒤에는 코드로 들어올 수 없음)
// 코드를 메일로 보내고 맞는지 확인하는 일은 백엔드 /login/code가 함
export function LoginCodeForm({ onLogin, onBack }: { onLogin: (user: User) => void; onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false); // 코드를 보낸 뒤에만 코드 입력칸을 보여 줌
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function run(work: () => Promise<void>) {
    if (pending) return;
    setError("");
    setPending(true);
    try {
      await work();
    } catch (error) {
      setError(error instanceof Error ? error.message : "로그인에 실패했습니다.");
    } finally {
      setPending(false);
    }
  }

  async function sendCode() {
    await api("/login/code", { email });
    setCode("");
    setSent(true);
  }

  async function login() {
    onLogin(await api<User>("/login/code/verify", { email, code }));
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(sent ? login : sendCode);
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>
          <h1>최초 로그인</h1>
        </CardTitle>
        <CardDescription>등록된 이메일로 6자리 코드를 보내 드려요.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="code-email">이메일</FieldLabel>
              <Input
                id="code-email"
                type="email"
                autoComplete="username"
                placeholder="m@example.com"
                required
                autoFocus
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setSent(false); // 이메일을 고치면 코드를 새로 받아야 함
                }}
              />
            </Field>
            {sent && (
              <Field>
                <FieldLabel htmlFor="code">코드</FieldLabel>
                <Input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6자리 숫자"
                  pattern="[0-9]{6}"
                  title="메일로 받은 6자리 숫자"
                  required
                  autoFocus
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} // 붙여 넣을 때 딸려 온 공백은 지움
                />
                <FieldDescription>
                  등록된 이메일이면 코드가 도착해요. 안 보이면 스팸함과 이메일 주소를 확인해 주세요.
                </FieldDescription>
              </Field>
            )}
            <FieldError>{error}</FieldError>
            <Field>
              <Button type="submit" disabled={pending}>
                {sent ? "로그인" : "코드 받기"}
              </Button>
              {sent && (
                <Button variant="outline" type="button" disabled={pending} onClick={() => void run(sendCode)}>
                  코드 다시 받기
                </Button>
              )}
              <Button variant="ghost" type="button" onClick={onBack}>
                돌아가기
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
