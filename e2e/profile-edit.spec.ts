import { expect, test } from "@playwright/test";
import {
  createServiceClient,
  hasAdminSessionEnv,
  loginAsAdmin,
} from "./helpers/admin-session";
import { PNG } from "./helpers/post-seed";
import {
  describeProfile,
  listProfileObjects,
  readProfileRow,
  restoreProfile,
  snapshotProfile,
  type ProfileSnapshot,
} from "./helpers/profile-seed";

// 프로필 수정(Task 023)을 실데이터로 검증한다. `profiles`는 운영 실데이터(관리자 1행)라 시작 시점의 값을 기록해 두고
// 매 테스트 뒤에 원래 이름·이미지로 되돌리며, 테스트가 올린 `profile/` 객체를 지운다. 운영 Supabase를 쓰므로 로컬 전용이다.
test.skip(Boolean(process.env.CI), "운영 Supabase에 쓰므로 로컬 전용");
test.skip(
  !hasAdminSessionEnv(),
  "관리자 세션·서비스 키용 환경 변수(.env.local)가 필요합니다",
);

const E2E_NAME = "[e2e] 프로필";
const header = "[data-testid='header-profile']";

/** 이름·이미지를 [저장]하고 메인으로 이동했는지 기다린다 */
async function saveAndWait(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("프로필이 저장되었습니다")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
}

test.describe("프로필 수정 (관리자)", () => {
  let snapshot: ProfileSnapshot;

  test.beforeAll(async () => {
    snapshot = await snapshotProfile();
  });

  test.beforeEach(async ({ context }) => {
    await loginAsAdmin(context);
  });

  test.afterEach(async () => {
    await restoreProfile(snapshot);
    expect(
      describeProfile({
        row: (await readProfileRow())!,
        objects: await listProfileObjects(),
      }),
    ).toBe(describeProfile(snapshot));
  });

  test("이름을 바꿔 저장하면 메인으로 이동하고 헤더 중앙 이름에 바로 반영된다", async ({
    page,
  }) => {
    await page.goto("/profile/edit");
    await expect(page.getByLabel("표시 이름")).toHaveValue(
      snapshot.row.displayName,
    );
    await page.getByLabel("표시 이름").fill(E2E_NAME);
    await saveAndWait(page);

    await expect(page.locator(header)).toContainText(E2E_NAME);
    expect((await readProfileRow())?.displayName).toBe(E2E_NAME);
    // 새로고침해도(서버 캐시가 재검증되어) 같은 이름이다
    await page.reload();
    await expect(page.locator(header)).toContainText(E2E_NAME);
  });

  test("이미지를 올리면 반영되고, 교체하면 이전 객체가 지워지고, 제거하면 null이 된다", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const png = { name: "a.png", mimeType: "image/png", buffer: PNG };

    // 1) 업로드
    await page.goto("/profile/edit");
    await page.getByLabel("프로필 이미지").setInputFiles(png);
    await saveAndWait(page);
    const first = (await readProfileRow())?.avatarUrl;
    expect(first).toContain("/thumbnails/profile/");
    await expect(page.locator(`${header} img`)).toHaveAttribute("src", first!);
    const firstPath = `profile/${first!.split("/profile/")[1]}`;
    expect(await listProfileObjects()).toContain(firstPath);

    // 2) 교체: 이전 객체는 저장 성공 뒤 지워진다
    await page.goto("/profile/edit");
    await page.getByLabel("프로필 이미지").setInputFiles(png);
    await saveAndWait(page);
    const second = (await readProfileRow())?.avatarUrl;
    expect(second).not.toBe(first);
    await expect.poll(() => listProfileObjects()).not.toContain(firstPath);

    // 3) 제거: avatar_url이 null이 되고 객체도 지워진다
    await page.goto("/profile/edit");
    await page.getByRole("button", { name: "이미지 제거" }).click();
    await saveAndWait(page);
    expect((await readProfileRow())?.avatarUrl).toBeNull();
    await expect.poll(() => listProfileObjects()).toEqual(snapshot.objects);
  });

  test("이름만 바꾸면 기존 이미지와 객체는 그대로다", async ({ page }) => {
    const png = { name: "a.png", mimeType: "image/png", buffer: PNG };
    await page.goto("/profile/edit");
    await page.getByLabel("프로필 이미지").setInputFiles(png);
    await saveAndWait(page);
    const avatar = (await readProfileRow())?.avatarUrl;
    const objects = await listProfileObjects();

    await page.goto("/profile/edit");
    await page.getByLabel("표시 이름").fill(E2E_NAME);
    await saveAndWait(page);

    expect((await readProfileRow())?.avatarUrl).toBe(avatar);
    expect(await listProfileObjects()).toEqual(objects);
  });

  test("로그인 때 쓰는 프로필 보장(없을 때만 생성)은 수정값을 덮어쓰지 않는다", async () => {
    const row = (await readProfileRow())!;
    await createServiceClient()
      .from("profiles")
      .update({ display_name: E2E_NAME })
      .eq("id", row.id);

    // login-flow.ts의 ensureProfile과 같은 호출(이미 있으면 건드리지 않는다)
    const { error } = await createServiceClient()
      .from("profiles")
      .upsert(
        { id: row.id, display_name: "기본 이름" },
        { onConflict: "id", ignoreDuplicates: true },
      );
    expect(error).toBeNull();
    expect((await readProfileRow())?.displayName).toBe(E2E_NAME);
  });

  test("잘못된 입력은 필드 오류로 막히고 DB는 그대로다", async ({ page }) => {
    await page.goto("/profile/edit");
    await page.getByLabel("표시 이름").fill("가".repeat(31));
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByText(/30자 이하/)).toBeVisible();
    expect((await readProfileRow())?.displayName).toBe(
      snapshot.row.displayName,
    );
  });
});
