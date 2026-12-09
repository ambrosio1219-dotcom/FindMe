// Next.js 공식 문서의 TypeScript용 기본 설정 (node_modules/next/dist/docs/app/api-reference/config/eslint.md)
// core-web-vitals: Next.js·React·React Hooks 규칙, typescript: any 금지·미사용 변수 등 TypeScript 규칙
// 규칙을 끄거나 완화하지 않는다. 검사에서 빼는 것은 빌드 결과물과 자동 생성 파일뿐
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
