import { expect, test } from "@playwright/test";
import { hasAdminSessionEnv, loginAsAdmin } from "./helpers/admin-session";
import { firstDevLogPath } from "./helpers/dev-log";

// 프로덕션 빌드(`next start`)에서만 의미가 있다: 개발 일기는 게시(Task 022-C)·수정(Task 022-U)·삭제(Task 022-D)가, 프로필 수정(Task 023)이 모두 열렸다.
// 예: npm run build && npm run start -- -p 3200 → E2E_PROD_BUILD=1 E2E_PORT=3200 npx playwright test dev-log-prod-gate
// 삭제 실행은 시드 일기를 지우지 않도록 여기서는 다이얼로그를 열고 [취소]까지만 확인한다(실행은 dev-log-delete.spec.ts).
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

test("프로덕션에서 관리자에게 [수정]·[삭제]가 보이고 수정 모드가 열린다(저장하지 않음)", async ({
  page,
  context,
}) => {
  await loginAsAdmin(context);
  const detail = await firstDevLogPath(page);
  await page.goto(detail);
  await expect(page.getByRole("link", { name: "수정" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "삭제" })).toHaveCount(1);

  // 삭제 다이얼로그는 열었다가 [취소]만 한다(시드 일기는 지우지 않는다)
  await page.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(page.getByText("개발 일기를 삭제할까요?")).toBeVisible();
  await page.getByRole("button", { name: "취소" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("link", { name: "수정" }).click();
  await expect(page).toHaveURL(new RegExp(`${detail}\\?edit=1$`));
  await expect(
    page.getByRole("heading", { level: 1, name: "개발 일기 수정" }),
  ).toBeVisible();
  await expect(page.getByLabel("제목")).not.toHaveValue("");
  // 시드 일기는 수정하지 않는다. 변경 없이 [취소]하면 바로 읽기 모드로 돌아온다
  await page.getByRole("button", { name: "취소" }).click();
  await expect(page).toHaveURL(detail);
});

test("프로덕션에서 방문자의 ?edit=1·프로필 수정은 로그인으로, 없는 id는 404다", async ({
  page,
}) => {
  const detail = await firstDevLogPath(page);
  const visitor = await page.request.get(`${detail}?page=2&edit=1`, {
    maxRedirects: 0,
  });
  expect(visitor.status()).toBe(307);
  expect(visitor.headers()["location"]).toContain("/login?next=");

  const missing = await page.goto(
    "/dev-logs/00000000-0000-4000-8000-000000000000?edit=1",
  );
  expect(missing?.status()).toBe(404);
  const profile = await page.request.get("/profile/edit", {
    maxRedirects: 0,
  });
  expect(profile.status()).toBe(307);
  expect(profile.headers()["location"]).toContain(
    "/login?next=%2Fprofile%2Fedit",
  );
});

test("프로덕션에서 관리자에게 프로필 수정 폼이 열린다(저장하지 않음)", async ({
  page,
  context,
}) => {
  await loginAsAdmin(context);
  const response = await page.goto("/profile/edit");
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveText("프로필 수정");
  await expect(page.getByLabel("표시 이름")).not.toHaveValue("");
  // 변경 없이 [취소]하면 바로 메인으로 돌아간다
  await page.getByRole("button", { name: "취소" }).click();
  await expect(page).toHaveURL(/\/$/);
});
