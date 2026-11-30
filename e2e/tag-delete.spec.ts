import { expect, test } from "@playwright/test";
import {
  createServiceClient,
  hasAdminSessionEnv,
  loginAsAdmin,
} from "./helpers/admin-session";
import {
  assertSeedDevLogsIntact,
  cleanupDevLogs,
  E2E_PREFIX,
  seedDevLog,
  snapshotSeedDevLogs,
} from "./helpers/dev-log-seed";
import { seedTag } from "./helpers/post-seed";

// 태그 삭제(Task 025)를 실데이터로 검증한다. 운영 Supabase에 쓰므로 만든 태그·일기에는 `[e2e]`를 붙이고
// 시나리오마다 서비스 키로 지우며, 시드 개발 일기가 그대로인지 확인한다.

/** 테스트마다 다른 짧은 접미어 */
function suffix() {
  return String(Date.now()).slice(-6);
}

/** 이름으로 태그 행 수를 센다 */
async function countTag(name: string): Promise<number> {
  const { count, error } = await createServiceClient()
    .from("tags")
    .select("id", { count: "exact", head: true })
    .eq("name", name);
  if (error) throw new Error(`태그 조회 실패: ${error.message}`);
  return count ?? 0;
}

test.describe("태그 삭제 (실데이터)", () => {
  test.skip(Boolean(process.env.CI), "운영 Supabase에 쓰므로 로컬 전용");
  test.skip(
    !hasAdminSessionEnv(),
    "관리자 세션·서비스 키용 환경 변수(.env.local)가 필요합니다",
  );

  let seedIds: string[] = [];

  test.beforeAll(async () => {
    await cleanupDevLogs();
    seedIds = await snapshotSeedDevLogs();
  });

  test.beforeEach(async ({ context }) => {
    await loginAsAdmin(context);
  });

  test.afterEach(async () => {
    await cleanupDevLogs();
    await assertSeedDevLogsIntact(seedIds);
  });

  test("연결이 없는 태그는 확인 후 삭제되고, 연결된 태그에는 삭제 버튼이 없다", async ({
    page,
  }) => {
    const id = suffix();
    const unused = `${E2E_PREFIX}미사용${id}`;
    const used = `${E2E_PREFIX}사용중${id}`;
    await seedTag(unused);
    await seedDevLog({ title: `${E2E_PREFIX}일기${id}`, tagNames: [used] });

    await page.goto("/dev-logs/new");
    await expect(
      page.getByRole("button", { name: `${used} 태그 삭제` }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: `${unused} 태그 삭제` }).click();
    await expect(page.getByText("태그를 삭제할까요?")).toBeVisible();
    await page.getByRole("button", { name: "삭제", exact: true }).click();

    // 다이얼로그가 열려 있는 동안은 배경 버튼이 접근성 트리에서 숨겨지므로 성공 토스트로 완료를 기다린다
    await expect(page.getByText("태그를 삭제했습니다")).toBeVisible();
    await expect(
      page.getByRole("button", { name: `${unused} 태그 삭제` }),
    ).toHaveCount(0);
    expect(await countTag(unused)).toBe(0);
    expect(await countTag(used)).toBe(1);
  });

  test("취소하면 태그가 남는다", async ({ page }) => {
    const unused = `${E2E_PREFIX}취소${suffix()}`;
    await seedTag(unused);

    await page.goto("/dev-logs/new");
    await page.getByRole("button", { name: `${unused} 태그 삭제` }).click();
    await page.getByRole("button", { name: "취소" }).click();

    expect(await countTag(unused)).toBe(1);
  });

  test("화면이 열린 사이 연결된 태그는 서버가 거부하고 태그·연결을 유지한다", async ({
    page,
  }) => {
    const id = suffix();
    const tag = `${E2E_PREFIX}경쟁${id}`;
    const tagId = await seedTag(tag);

    await page.goto("/dev-logs/new");
    const button = page.getByRole("button", { name: `${tag} 태그 삭제` });
    await expect(button).toBeVisible();
    // 화면에는 미사용으로 보이는 사이에 다른 곳에서 일기에 연결된 상황
    const logId = await seedDevLog({ title: `${E2E_PREFIX}일기${id}` });
    const link = await createServiceClient()
      .from("dev_log_tags")
      .insert({ dev_log_id: logId, tag_id: tagId });
    expect(link.error).toBeNull();
    await button.click();
    await page.getByRole("button", { name: "삭제", exact: true }).click();

    await expect(
      page.getByText("사용 중인 태그는 삭제할 수 없습니다"),
    ).toBeVisible();
    expect(await countTag(tag)).toBe(1);
  });
});
