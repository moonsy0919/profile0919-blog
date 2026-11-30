import { expect, test } from "@playwright/test";
import { loginAsAdmin, hasAdminSessionEnv } from "./helpers/admin-session";
import { firstDevLogPath } from "./helpers/dev-log";
import { SEED_SLUGS } from "./helpers/post-seed";

// Task 024: 관리 UI 비노출·리디렉션·날씨 연출 범위를 열린 경로 전체에서 확인한다.
// 실데이터(글·개발 일기)를 읽으므로 CI에서는 건너뛴다.
test.skip(Boolean(process.env.CI), "실데이터 E2E는 로컬 전용");

/** 방문자 HTML 어디에도 있어서는 안 되는 관리 경로 */
const ADMIN_HREFS = ["/posts/new", "/dev-logs/new", "/profile/edit"];
/** 방문자에게 보이면 안 되는 관리 버튼·링크 이름 */
const ADMIN_NAMES = ["작성", "게시", "수정", "삭제", "프로필", "로그아웃"];

/**
 * 방문자 응답 HTML에 관리 경로가 없고 화면에 관리 버튼이 없는지 본다.
 * @param path 확인할 경로
 */
async function expectNoAdminUi(
  page: import("@playwright/test").Page,
  path: string,
) {
  const html = await (await page.request.get(path)).text();
  for (const href of ADMIN_HREFS) {
    expect(html, `${path} HTML에 ${href}`).not.toContain(`href="${href}"`);
  }
  await page.goto(path);
  for (const name of ADMIN_NAMES) {
    await expect(
      page.getByRole("button", { name, exact: true }),
      `${path} 버튼 ${name}`,
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name, exact: true }),
      `${path} 링크 ${name}`,
    ).toHaveCount(0);
  }
}

test.describe("방문자에게는 열린 경로 어디에서도 관리 UI가 없다", () => {
  test("메인·개발 일기 목록", async ({ page }) => {
    await expectNoAdminUi(page, "/");
    await expectNoAdminUi(page, "/dev-logs");
  });

  test("게시글 상세·개발 일기 상세", async ({ page }) => {
    await expectNoAdminUi(page, `/posts/${SEED_SLUGS[0]}`);
    await expectNoAdminUi(page, await firstDevLogPath(page));
  });
});

test.describe("비관리자는 관리 경로에서 로그인으로 가며 쿼리를 잃지 않는다", () => {
  test("개발 일기 ?edit=1은 edit·page를 next에 담는다", async ({ page }) => {
    const detail = await firstDevLogPath(page);
    const target = `${detail}?page=2&edit=1`;
    await page.goto(target);
    await expect(page).toHaveURL(`/login?next=${encodeURIComponent(target)}`);
  });

  test("게시글 ?edit=1은 tag·page·edit을 모두 담는다", async ({ page }) => {
    const target = `/posts/${SEED_SLUGS[0]}?tag=Next.js&page=2&edit=1`;
    await page.goto(target);
    const next = new URL(page.url()).searchParams.get("next");
    expect(new URL(page.url()).pathname).toBe("/login");
    expect(next).toBe(target);
  });
});

test.describe("메인 외 페이지에는 날씨 연출이 없다", () => {
  for (const path of ["/login", "/dev-logs", `/posts/${SEED_SLUGS[0]}`]) {
    test(`${path}에는 하늘·시계 요소가 없다`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("[data-time]")).toHaveCount(0);
      await expect(page.locator("[data-sky-scrim]")).toHaveCount(0);
      await expect(page.locator("[data-header-slot]")).toHaveCount(0);
    });
  }

  test("메인에는 하늘 장면이 있다(비교 기준)", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-time]")).toHaveCount(1);
  });
});

test.describe("관리자 헤더 버튼", () => {
  test.skip(!hasAdminSessionEnv(), "관리자 세션 환경 변수가 필요합니다");

  test("[작성]은 작성 폼으로, [프로필]은 프로필 수정으로 이동한다", async ({
    page,
    context,
  }) => {
    await loginAsAdmin(context);
    await page.goto("/");
    await page.getByRole("link", { name: "작성", exact: true }).click();
    await expect(page).toHaveURL("/posts/new");
    await page.goto("/");
    await page.getByRole("link", { name: "프로필", exact: true }).click();
    await expect(page).toHaveURL("/profile/edit");
  });
});
