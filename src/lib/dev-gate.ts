import { notFound } from "next/navigation";

/**
 * 개발 전용 경로(예: /weather-header 미리보기)를 프로덕션에서 닫는다.
 * 프로덕션(NODE_ENV=production)이면 notFound()를 던지고, 개발·테스트 환경에서는 통과한다.
 * 상태 코드를 404로 확정하려면 Suspense·loading.tsx 경계보다 바깥인 layout에서 호출해야 한다.
 */
export function assertDevOnly(): void {
  if (process.env.NODE_ENV === "production") notFound();
}
