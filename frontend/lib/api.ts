// /login, /me 응답: 로그인한 사용자와 관리자 여부(백엔드가 판단)
export type User = { email: string; is_admin: boolean };

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`http://${window.location.hostname}:8080${path}`, {
    credentials: "include",
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  }).catch(() => {
    throw new Error("백엔드에 연결할 수 없습니다.");
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(response.status, typeof error.detail === "string"
      ? error.detail : "요청을 처리하지 못했습니다.");
  }
  return response.json();
}