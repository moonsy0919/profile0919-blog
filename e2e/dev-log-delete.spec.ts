import { expect, test, type Page } from "@playwright/test";
import {
  createServiceClient,
  hasAdminSessionEnv,
  loginAsAdmin,
} from "./helpers/admin-session";
import {
  assertSeedDevLogsIntact,
  cleanupDevLogs,
  deleteDevLogById,
  E2E_PREFIX,
  readDevLogById,
  seedDevLog,
  snapshotSeedDevLogs,
} from "./helpers/dev-log-seed";
import {
  cleanup as cleanupPostSeed,
  objectExists,
  seedImage,
} from "./helpers/post-seed";

// 개발 일기 삭제(Task 022-D)를 실데이터로 검증한다. 삭제 대상은 서비스 키로 만든 `[e2e]` 일기뿐이고
// 시드 개발 일기는 건드리지 않는다(매 테스트 뒤에 id·수정 시각·제목이 그대로인지 확인한다).
// 운영 Supabase를 쓰므로 로컬 전용이다.
test.skip(Boolean(process.env.CI), "운영 Supabase에 쓰므로 로컬 전용");
test.skip(
  !hasAdminSessionEnv(),
  "관리자 세션·서비스 키용 환경 변수(.env.local)가 필요합니다",
);

const devLogSection = "section[aria-labelledby='dev-log-heading']";

/** 테스트마다 다른 짧은 접미어 */
function suffix() {
  return String(Date.now()).slice(-6);
}

/** 일기의 태그 연결 행 수를 센다(cascade 확인) */
async function countLinks(devLogId: string): Promise<number> {
  const { count, error } = await createServiceClient()
    .from("dev_log_tags")
    .select("tag_id", { count: "exact", head: true })
    .eq("dev_log_id", devLogId);
  if (error) throw new Error(`태그 연결 조회 실패: ${error.message}`);
  return count ?? 0;
}

/** 상세에서 [삭제]를 눌러 확인 다이얼로그를 연다 */
async function openDeleteDialog(page: Page, id: string) {
  await page.goto(`/dev-logs/${id}`);
  await page.getByRole("button", { name: "삭제", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("개발 일기를 삭제할까요?")).toBeVisible();
  await expect(
    dialog.getByText("삭제한 개발 일기는 되돌릴 수 없습니다."),
  ).toBeVisible();
  return dialog;
}

/** 다이얼로그의 [삭제]를 눌러 삭제를 확정하고 토스트를 기다린다 */
async function confirmDelete(page: Page) {
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "삭제", exact: true })
    .click();
  await expect(page.getByText("개발 일기가 삭제되었습니다")).toBeVisible();
}

test.describe("개발 일기 삭제 (관리자)", () => {
  let seedState: string[] = [];

  test.beforeAll(async () => {
    await cleanupDevLogs();
    seedState = await snapshotSeedDevLogs();
  });

  test.beforeEach(async ({ context }) => {
    await loginAsAdmin(context);
  });

  test.afterEach(async () => {
    await cleanupPostSeed();
    await cleanupDevLogs();
    await assertSeedDevLogsIntact(seedState);
  });

  test("[삭제]를 확인하면 목록·메인·상세·sitemap·DB·Storage에서 모두 사라진다", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const key = suffix();
    const title = `${E2E_PREFIX} 삭제 대상 ${key}`;
    const image = await seedImage("dev-logs");
    const id = await seedDevLog({
      title,
      thumbnailUrl: image.url,
      tagNames: [`${E2E_PREFIX}D${key}`],
    });

    // 최신 일기라 메인 영역과 목록 1페이지에 보인다
    await page.goto("/");
    await expect(
      page.locator(`${devLogSection} article`).filter({ hasText: title }),
    ).toHaveCount(1);

    await openDeleteDialog(page, id);
    await confirmDelete(page);
    await expect(page).toHaveURL(/\/dev-logs$/);

    // 수락 기준: 메인 영역·목록에서 사라지고 상세 URL은 404
    await expect(
      page.locator("article").filter({ hasText: title }),
    ).toHaveCount(0);
    await page.goto("/");
    await expect(
      page.locator(`${devLogSection} article`).filter({ hasText: title }),
    ).toHaveCount(0);
    expect((await page.request.get(`/dev-logs/${id}`)).status()).toBe(404);
    await page.goto(`/dev-logs/${id}`);
    await expect(page.locator("header")).toHaveCount(1);
    await expect(page.locator("main")).toHaveCount(1);
    expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain(
      `/dev-logs/${id}<`,
    );

    // DB 행과 태그 연결(cascade), Storage 객체까지 정리된다
    expect(await readDevLogById(id)).toBeNull();
    expect(await countLinks(id)).toBe(0);
    await expect.poll(() => objectExists(image.path)).toBe(false);
  });

  test("다이얼로그를 연 사이 이미 지워진 일기는 안내 후 목록으로 이동한다", async ({
    page,
  }) => {
    const id = await seedDevLog({ title: `${E2E_PREFIX} 사라짐 ${suffix()}` });

    await openDeleteDialog(page, id);
    await deleteDevLogById(id);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "삭제", exact: true })
      .click();

    await expect(page.getByText("이미 삭제된 개발 일기입니다.")).toBeVisible();
    await expect(page).toHaveURL(/\/dev-logs$/);
  });

  test("[취소]와 Esc는 일기도 이미지도 지우지 않고 상세에 머문다", async ({
    page,
  }) => {
    const image = await seedImage("dev-logs");
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 취소 ${suffix()}`,
      thumbnailUrl: image.url,
    });

    const dialog = await openDeleteDialog(page, id);
    await dialog.getByRole("button", { name: "취소" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await openDeleteDialog(page, id);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await expect(page).toHaveURL(new RegExp(`/dev-logs/${id}$`));
    expect(await readDevLogById(id)).not.toBeNull();
    expect(await objectExists(image.path)).toBe(true);
  });

  test("썸네일이 없는 일기도 삭제되고 다른 객체는 건드리지 않는다", async ({
    page,
  }) => {
    const bystander = await seedImage("dev-logs"); // 어떤 일기에도 붙이지 않은 객체
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 무썸네일 ${suffix()}`,
    });

    await openDeleteDialog(page, id);
    await confirmDelete(page);

    expect(await readDevLogById(id)).toBeNull();
    expect(await objectExists(bystander.path)).toBe(true);
  });

  test("버킷 밖 썸네일 일기는 삭제만 하고 Storage는 건드리지 않는다", async ({
    page,
  }) => {
    const key = suffix();
    const bystander = await seedImage("dev-logs");
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 외부썸네일 ${key}`,
      thumbnailUrl: `https://example.com/${key}.png`,
    });

    await openDeleteDialog(page, id);
    await confirmDelete(page);

    expect(await readDevLogById(id)).toBeNull();
    expect(await objectExists(bystander.path)).toBe(true);
  });

  test("posts 폴더의 이미지를 가리키는 일기를 지워도 그 이미지는 남는다", async ({
    page,
  }) => {
    const other = await seedImage("posts");
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 폴더보호 ${suffix()}`,
      thumbnailUrl: other.url,
    });

    await openDeleteDialog(page, id);
    await confirmDelete(page);

    expect(await readDevLogById(id)).toBeNull();
    expect(await objectExists(other.path)).toBe(true);
  });
});
