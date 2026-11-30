import { expect, test, type Page } from "@playwright/test";
import { hasAdminSessionEnv, loginAsAdmin } from "./helpers/admin-session";
import {
  assertSeedDevLogsIntact,
  cleanupDevLogs,
  countE2eDevLogs,
  E2E_PREFIX,
  readDevLogByTitle,
  snapshotSeedDevLogIds,
} from "./helpers/dev-log-seed";

// 개발 일기 게시(Task 022-C)를 실데이터로 검증한다. 운영 Supabase에 쓰므로 만든 일기·태그에는 `[e2e]`를 붙이고
// 시나리오마다 서비스 키로 지우며, 시드 개발 일기는 시작 시점의 id 목록과 같은지 매번 확인한다.
const SEARCH = "태그 검색 또는 새 태그 입력";
const GITHUB_ERROR = "https://github.com/ 로 시작하는 주소를 입력해 주세요";

/** 테스트마다 다른 짧은 접미어 */
function suffix() {
  return String(Date.now()).slice(-6);
}

/** 게시 폼에 필수 값을 채운다 */
async function fillDevLogForm(page: Page, title: string) {
  await page.goto("/dev-logs/new");
  await page.getByLabel("제목").fill(title);
  await page.getByLabel("본문").fill("## e2e 본문\n\n개발 일기 생성 테스트");
}

test.describe("개발 일기 게시 접근 제한", () => {
  test("비관리자가 /dev-logs/new를 열면 로그인으로 보낸다(프로덕션 포함)", async ({
    page,
  }) => {
    await page.goto("/dev-logs/new");
    await expect(page).toHaveURL(/\/login\?next=%2Fdev-logs%2Fnew$/);
  });
});

test.describe("개발 일기 게시 (실데이터)", () => {
  test.skip(Boolean(process.env.CI), "운영 Supabase에 쓰므로 로컬 전용");
  test.skip(
    !hasAdminSessionEnv(),
    "관리자 세션·서비스 키용 환경 변수(.env.local)가 필요합니다",
  );

  let seedIds: string[] = [];

  test.beforeAll(async () => {
    await cleanupDevLogs();
    seedIds = await snapshotSeedDevLogIds();
    expect(seedIds.length, "시드 개발 일기가 있어야 합니다").toBeGreaterThan(0);
  });

  test.beforeEach(async ({ context }) => {
    await loginAsAdmin(context);
  });

  test.afterEach(async () => {
    await cleanupDevLogs();
    await assertSeedDevLogsIntact(seedIds);
  });

  test("게시하면 DB에 저장되고 상세로 이동하며 목록·메인에 바로 보인다", async ({
    page,
  }) => {
    const id = suffix();
    const title = `${E2E_PREFIX} 게시 ${id}`;
    const tag = `${E2E_PREFIX}Tag${id}`;
    const github = `https://github.com/example/e2e-${id}`;
    await fillDevLogForm(page, title);
    await page.getByLabel("GitHub URL (선택)").fill(github);
    await page.getByPlaceholder(SEARCH).fill(tag);
    await page.getByRole("button", { name: "추가" }).click();
    await expect(page.getByLabel(`${tag} 태그 제거`)).toBeVisible();

    await page.getByRole("button", { name: "게시", exact: true }).click();
    await expect(page.getByText("개발 일기가 저장되었습니다")).toBeVisible();
    await expect(page).toHaveURL(/\/dev-logs\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "GitHub 저장소 열기" }),
    ).toHaveAttribute("href", github);

    const saved = await readDevLogByTitle(title);
    expect(saved?.githubUrl).toBe(github);
    expect(saved?.tagNames).toEqual([tag]);
    expect(page.url()).toContain(`/dev-logs/${saved?.id}`);

    // 재검증된 목록과 메인 영역의 첫 카드가 새 일기다(최신순)
    await page.goto("/dev-logs");
    await expect(page.locator("article").first()).toContainText(title);
    await page.goto("/");
    await expect(
      page
        .locator("section[aria-labelledby='dev-log-heading'] article")
        .first(),
    ).toContainText(title);
  });

  test("GitHub URL을 비우면 null로 저장되고 상세에 GitHub 링크가 없다", async ({
    page,
  }) => {
    const title = `${E2E_PREFIX} 링크없음 ${suffix()}`;
    await fillDevLogForm(page, title);
    await page.getByRole("button", { name: "게시", exact: true }).click();
    await expect(page).toHaveURL(/\/dev-logs\/[0-9a-f-]{36}$/);

    const saved = await readDevLogByTitle(title);
    expect(saved?.githubUrl).toBeNull();
    expect(saved?.tagNames).toEqual([]);
    await expect(
      page.getByRole("link", { name: "GitHub 저장소 열기" }),
    ).toHaveCount(0);
  });

  test("잘못된 GitHub URL이면 필드 오류를 보이고 저장하지 않으며 입력값을 유지한다", async ({
    page,
  }) => {
    const title = `${E2E_PREFIX} 잘못된URL ${suffix()}`;
    await fillDevLogForm(page, title);
    await page
      .getByLabel("GitHub URL (선택)")
      .fill("https://example.com/not-github");
    await page.getByRole("button", { name: "게시", exact: true }).click();

    await expect(page.getByText(GITHUB_ERROR, { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/dev-logs\/new$/);
    await expect(page.getByLabel("제목")).toHaveValue(title);
    expect(await countE2eDevLogs()).toBe(0);
  });

  test("변경이 있을 때 [취소]는 이탈 확인을 거쳐 메인으로 돌아간다", async ({
    page,
  }) => {
    await fillDevLogForm(page, `${E2E_PREFIX} 취소`);
    await page.getByRole("button", { name: "취소" }).click();
    await expect(page.getByText("저장하지 않고 나갈까요?")).toBeVisible();
    await page.getByRole("button", { name: "나가기" }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(await countE2eDevLogs()).toBe(0);
  });
});
