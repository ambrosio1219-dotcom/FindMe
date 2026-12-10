import type { NextConfig } from "next";

// 브라우저는 같은 주소의 /api/... 로 요청하고, Next.js가 백엔드로 넘긴다.
// BACKEND_URL은 서버 전용 환경 변수(Vercel 프로젝트 설정, 빌드 시점에 읽음). 없으면 로컬 백엔드.
const backendUrl = process.env.BACKEND_URL ?? "http://127.0.0.1:8080";

const nextConfig: NextConfig = {
  // Vercel 기본 주소로 들어오면 운영 도메인(.com)으로 이동
  redirects: async () => [
    {
      source: "/:path*",
      has: [{ type: "host", value: "find-me-ten-eta.vercel.app" }],
      destination: "https://www.paulrs.com/:path*",
      permanent: true,
    },
  ],
  rewrites: async () => [
    { source: "/api/:path*", destination: `${backendUrl}/:path*` },
  ],
};

export default nextConfig;
