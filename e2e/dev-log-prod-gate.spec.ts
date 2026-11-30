import { expect, test } from "@playwright/test";
import { hasAdminSessionEnv, loginAsAdmin } from "./helpers/admin-session";
import { firstDevLogPath } from "./helpers/dev-log";

// 프로덕션 빌드(`next start`)에서만 의미가 있다: 개발 일기는 게시(Task 022-C)만 열렸고
// 수정·삭제는 아직 더미라(22-U·22-D 전까지) 관리자에게도 [수정]·[삭제]·?edit=1을 보이지 않는다.
// 예: npm run build && npm run start -- -p 3200 → E2E_PROD_BUILD=1 E2E_PORT=3200 npx playwright test dev-log-prod-gate
// Task 022-U·022-D에서 해당 게이트를 풀 때 이 스펙도 함께 정리한다.
test.skip(
  !process.env.E2E_PROD_BUILD,
  "프로덕션 빌드 서버를 띄운 로컬 실행 전용",
);
test.skip(
  !hasAdminSessionEnv(),
  "관리자 세션 주입용 환경 변수(.env.local)가 필요합니다",
);

const devLogSection = "section[aria-labelledby='dev-log-heading']";

test("프로덕션에서 방문자에게는 [게시]가 보이지 않는다", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(`${devLogSection} article`)).toHaveCount(4);
  await expect(
    page
      .locator(devLogSection)
      .getByRole("link", { name: "게시", exact: true }),
  ).toHaveCount(0);
  await page.goto("/dev-logs");
  await expect(
    page.getByRole("link", { name: "게시", exact: true }),
  ).toHaveCount(0);
});

test("프로덕션에서 관리자에게 [게시]가 보이고 게시 폼이 열린다", async ({
  page,
  context,
}) => {
  await loginAsAdmin(context);
  await page.goto("/");
  await expect(
    page
      .locator(devLogSection)
      .getByRole("link", { name: "게시", exact: true }),
  ).toHaveAttribute("href", "/dev-logs/new");
  await page.goto("/dev-logs");
  await expect(
    page.getByRole("link", { name: "게시", exact: true }),
  ).toHaveAttribute("href", "/dev-logs/new");

  const response = await page.goto("/dev-logs/new");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1, name: "개발 일기 게시" }),
  ).toBeVisible();
});

test("프로덕션에서는 관리자에게도 개발 일기 [수정]·[삭제]·?edit=1이 닫혀 있다", async ({
  page,
  context,
}) => {
  await loginAsAdmin(context);
  const detail = await firstDevLogPath(page);
  await page.goto(detail);
  await expect(page.getByRole("link", { name: "수정" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "삭제" })).toHaveCount(0);

  const edit = await page.goto(`${detail}?edit=1`);
  expect(edit?.status()).toBe(404);
});
