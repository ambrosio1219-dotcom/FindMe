"use client";

import { useState } from "react";
import type { SubmitEvent } from "react";
import { cn } from "cn";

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

export function LoginForm({
  onLogin,
  className,
  ...props
}: React.ComponentProps<"div"> & { onLogin: (user: User) => void }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    setError("");
    setPending(true);

    try {
      const user = await api<User>("/login", {
        email: fields.get("email"),
        password: fields.get("password"),
      });
      onLogin(user);
    } catch (error) {
      setError(error instanceof Error ? error.message : "로그인에 실패했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>FindMe 로그인</h1>
          </CardTitle>
          <CardDescription>등록된 이메일로 로그인하세요.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">이메일</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="m@example.com"
                  required
                />
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">비밀번호</FieldLabel>
                  {/* 아직 기능 없음: 비밀번호 찾기 구현 시 연결 */}
                  <a
                    href="#"
                    className="ml-auto inline-block text-sm text-link underline-offset-4 hover:underline"
                  >
                    비밀번호를 잊으셨나요?
                  </a>
                </div>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
              <FieldError>{error}</FieldError>
              <Field>
                <Button type="submit" disabled={pending}>
                  {pending ? "로그인 중…" : "로그인"}
                </Button>
                {/* 아직 기능 없음: Supabase에서 Google 로그인을 켜야 동작 */}
                <Button variant="outline" type="button">
                  Google로 로그인
                </Button>
                <FieldDescription className="text-center">
                  계정이 없으신가요? <a href="#" className="text-link">회원가입</a>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
