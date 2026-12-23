// /login, /me 응답: 로그인한 사용자와 관리자 여부(백엔드가 판단)
export type User = { email: string; is_admin: boolean };

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

// [수정 12/23] keepalive: 페이지를 닫는 중에도 끝까지 보냄 (라운지·작업장에서 나갔다고 알릴 때)
export async function api<T>(path: string, body?: object, { keepalive = false } = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: "include",
    keepalive,
    ...(body && {
      method: "POST",
      // [추가 12/14] FormData(파일 업로드)는 브라우저가 Content-Type(경계값 포함)을 직접 붙이므로 그대로 보낸다
      ...(body instanceof FormData
        ? { body }
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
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