import { expect, test, type Page } from "@playwright/test";
import { hasAdminSessionEnv, loginAsAdmin } from "./helpers/admin-session";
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
  PNG,
  cleanup as cleanupPostSeed,
  objectExists,
  seedImage,
  storagePaths,
} from "./helpers/post-seed";

// 개발 일기 수정 모드(Task 022-U)를 실데이터로 검증한다. 수정 대상은 서비스 키로 만든 `[e2e]` 일기뿐이며,
// 운영 Supabase를 쓰므로 로컬 전용이고 일기·태그·Storage 객체를 끝에서 지운다.
// 시드 개발 일기는 id·수정 시각·제목이 시작 시점과 같은지 매 테스트 뒤에 확인한다.
test.skip(Boolean(process.env.CI), "운영 Supabase에 쓰므로 로컬 전용");
test.skip(
  !hasAdminSessionEnv(),
  "관리자 세션·서비스 키용 환경 변수(.env.local)가 필요합니다",
);

const SEARCH = "태그 검색 또는 새 태그 입력";
const GITHUB_LABEL = "GitHub URL (선택)";
const GITHUB_ERROR = "https://github.com/ 로 시작하는 주소를 입력해 주세요";
const STORAGE_UPLOAD = /\/storage\/v1\/object\/thumbnails\/(dev-logs\/[^/?]+)/;

/** 테스트마다 다른 짧은 접미어 */
function suffix() {
  return String(Date.now()).slice(-6);
}

/** 페이지가 보내는 Storage 업로드 요청의 객체 경로를 기록한다(끝에서 지운다) */
function trackUploads(page: Page) {
  page.on("request", (request) => {
    const match = request.url().match(STORAGE_UPLOAD);
    if (request.method() === "POST" && match) storagePaths.push(match[1]);
  });
}

/** 상세에서 [수정]을 눌러 수정 모드로 들어간다 */
async function openEditMode(page: Page, path: string) {
  await page.goto(path);
  await page.getByRole("link", { name: "수정" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "개발 일기 수정" }),
  ).toBeVisible();
}

test.describe("개발 일기 수정 모드 (관리자)", () => {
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

  test("[수정]으로 같은 URL의 수정 모드가 열리고 기존 값이 채워진다", async ({
    page,
  }) => {
    const key = suffix();
    const tag = `${E2E_PREFIX}A${key}`;
    const github = `https://github.com/example/e2e-edit-${key}`;
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 원래 ${key}`,
      content: "원래 본문",
      githubUrl: github,
      tagNames: [tag],
    });

    await openEditMode(page, `/dev-logs/${id}?page=2`);
    await expect(page).toHaveURL(
      new RegExp(`/dev-logs/${id}\\?page=2&edit=1$`),
    );
    await expect(page.getByLabel("제목")).toHaveValue(
      `${E2E_PREFIX} 원래 ${key}`,
    );
    await expect(page.getByLabel("본문")).toHaveValue("원래 본문");
    await expect(page.getByLabel(GITHUB_LABEL)).toHaveValue(github);
    await expect(page.getByLabel(`${tag} 태그 제거`)).toBeVisible();
    // 읽기 모드의 버튼은 DOM에 없다
    await expect(page.getByRole("link", { name: "목록으로" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "수정" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "삭제" })).toHaveCount(0);
  });

  test("저장하면 읽기 모드로 돌아가 값이 반영되고 메인·목록도 갱신된다", async ({
    page,
  }) => {
    const key = suffix();
    const oldTitle = `${E2E_PREFIX} 원래 ${key}`;
    const title = `${E2E_PREFIX} 수정됨 ${key}`;
    const oldTag = `${E2E_PREFIX}O${key}`;
    const newTag = `${E2E_PREFIX}N${key}`;
    const github = `https://github.com/example/e2e-saved-${key}`;
    const id = await seedDevLog({
      title: oldTitle,
      githubUrl: "https://github.com/example/old",
      tagNames: [oldTag],
    });
    const before = await readDevLogById(id);

    await openEditMode(page, `/dev-logs/${id}?page=2`);
    await page.getByLabel("제목").fill(title);
    await page.getByLabel("본문").fill("수정된 본문입니다");
    await page.getByLabel(GITHUB_LABEL).fill(github);
    await page.getByLabel(`${oldTag} 태그 제거`).click();
    await page.getByPlaceholder(SEARCH).fill(newTag);
    await page.getByRole("button", { name: "추가" }).click();
    // 등록·선택이 끝난 뒤 저장한다(칩이 보이기 전에 누르면 태그 없이 저장된다)
    await expect(page.getByLabel(`${newTag} 태그 제거`)).toBeVisible();
    await page.getByRole("button", { name: "저장" }).click();

    await expect(page.getByText("개발 일기가 수정되었습니다")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/dev-logs/${id}\\?page=2$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByText("수정된 본문입니다")).toBeVisible();
    const tags = page.getByRole("list", { name: "태그" });
    await expect(tags).toContainText(newTag);
    await expect(tags).not.toContainText(oldTag);
    await expect(
      page.getByRole("link", { name: "GitHub 저장소 열기" }),
    ).toHaveAttribute("href", github);

    const after = await readDevLogById(id);
    expect(after?.title).toBe(title);
    expect(after?.tagNames).toEqual([newTag]);
    // updated_at은 트리거가 갱신하고 created_at은 그대로다
    expect(after?.updatedAt).not.toBe(before?.updatedAt);
    expect(after?.createdAt).toBe(before?.createdAt);

    // 재검증된 목록과 메인 영역에는 새 제목만 보인다(최신 일기라 첫 카드)
    for (const [path, section] of [
      ["/dev-logs", "section[aria-labelledby='dev-log-list-heading']"],
      ["/", "section[aria-labelledby='dev-log-heading']"],
    ]) {
      await page.goto(path);
      const first = page.locator(`${section} article`).first();
      await expect(first).toContainText(title);
      await expect(first).not.toContainText(oldTitle);
    }
  });

  test("GitHub URL을 비우고 저장하면 null로 저장되고 상세에 링크가 없다", async ({
    page,
  }) => {
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 링크비움 ${suffix()}`,
      githubUrl: "https://github.com/example/will-clear",
    });

    await openEditMode(page, `/dev-logs/${id}`);
    await page.getByLabel(GITHUB_LABEL).fill("");
    await page.getByRole("button", { name: "저장" }).click();

    await expect(page.getByText("개발 일기가 수정되었습니다")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "GitHub 저장소 열기" }),
    ).toHaveCount(0);
    expect((await readDevLogById(id))?.githubUrl).toBeNull();
  });

  test("잘못된 GitHub URL이면 필드 오류를 보이고 저장하지 않으며 입력값을 유지한다", async ({
    page,
  }) => {
    const key = suffix();
    const title = `${E2E_PREFIX} 원래 ${key}`;
    const id = await seedDevLog({ title });

    await openEditMode(page, `/dev-logs/${id}`);
    await page.getByLabel("제목").fill(`${E2E_PREFIX} 바뀜 ${key}`);
    await page.getByLabel(GITHUB_LABEL).fill("https://example.com/not-github");
    await page.getByRole("button", { name: "저장" }).click();

    await expect(page.getByText(GITHUB_ERROR, { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/edit=1$/);
    await expect(page.getByLabel("제목")).toHaveValue(
      `${E2E_PREFIX} 바뀜 ${key}`,
    );
    expect((await readDevLogById(id))?.title).toBe(title);
  });

  test("이미지를 교체하면 저장 성공 뒤에 이전 객체를 지운다", async ({
    page,
  }) => {
    const old = await seedImage("dev-logs");
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 이미지교체 ${suffix()}`,
      thumbnailUrl: old.url,
    });
    trackUploads(page);

    await openEditMode(page, `/dev-logs/${id}`);
    await page
      .locator("#thumbnail-file")
      .setInputFiles({ name: "new.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByText("개발 일기가 수정되었습니다")).toBeVisible();

    const created = storagePaths.filter((path) => path !== old.path);
    expect(created).toHaveLength(1);
    expect(await objectExists(created[0])).toBe(true);
    await expect.poll(() => objectExists(old.path)).toBe(false);
    expect((await readDevLogById(id))?.thumbnailUrl).toContain(created[0]);
  });

  test("이미지를 제거하고 저장하면 이전 객체를 지우고 썸네일을 비운다", async ({
    page,
  }) => {
    const old = await seedImage("dev-logs");
    const id = await seedDevLog({
      title: `${E2E_PREFIX} 이미지제거 ${suffix()}`,
      thumbnailUrl: old.url,
    });

    await openEditMode(page, `/dev-logs/${id}`);
    await page.getByRole("button", { name: "이미지 제거" }).click();
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByText("개발 일기가 수정되었습니다")).toBeVisible();

    await expect.poll(() => objectExists(old.path)).toBe(false);
    expect((await readDevLogById(id))?.thumbnailUrl).toBeNull();
  });

  test("폼을 연 사이에 일기가 삭제되면 안내 후 목록으로 이동한다", async ({
    page,
  }) => {
    const id = await seedDevLog({ title: `${E2E_PREFIX} 사라질 ${suffix()}` });

    await openEditMode(page, `/dev-logs/${id}`);
    await deleteDevLogById(id);
    await page.getByLabel("제목").fill(`${E2E_PREFIX} 사라진 일기`);
    await page.getByRole("button", { name: "저장" }).click();

    await expect(page.getByText("개발 일기를 찾을 수 없습니다")).toBeVisible();
    await expect(page).toHaveURL(/\/dev-logs$/);
  });

  test("변경 후 [취소]는 이탈 확인을 거쳐 읽기 모드(edit만 제거)로 돌아간다", async ({
    page,
  }) => {
    const title = `${E2E_PREFIX} 취소 ${suffix()}`;
    const id = await seedDevLog({ title });

    await openEditMode(page, `/dev-logs/${id}?page=2`);
    await page.getByLabel("제목").fill(`${E2E_PREFIX} 바꾸다 취소`);
    await page.getByRole("button", { name: "취소" }).click();
    await expect(page.getByText("저장하지 않고 나갈까요?")).toBeVisible();
    await page.getByRole("button", { name: "나가기" }).click();

    await expect(page).toHaveURL(new RegExp(`/dev-logs/${id}\\?page=2$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    expect((await readDevLogById(id))?.title).toBe(title);
  });

  test("없는 id는 edit=1이어도 404다", async ({ page }) => {
    const response = await page.goto(
      "/dev-logs/00000000-0000-4000-8000-000000000000?edit=1",
    );
    expect(response?.status()).toBe(404);
  });
});

test.describe("개발 일기 수정 모드 (방문자)", () => {
  test.skip(Boolean(process.env.CI), "운영 Supabase에 쓰므로 로컬 전용");
  test.skip(
    !hasAdminSessionEnv(),
    "관리자 세션·서비스 키용 환경 변수(.env.local)가 필요합니다",
  );

  test.beforeEach(cleanupDevLogs);
  test.afterEach(cleanupDevLogs);

  test("?edit=1은 로그인으로 보내고 방문자 HTML에는 [수정]이 없다", async ({
    page,
  }) => {
    const id = await seedDevLog({ title: `${E2E_PREFIX} 방문자 ${suffix()}` });

    await page.goto(`/dev-logs/${id}`);
    await expect(page.getByRole("link", { name: "수정" })).toHaveCount(0);

    await page.goto(`/dev-logs/${id}?page=2&edit=1`);
    await expect(page).toHaveURL(/\/login\?next=/);
    const next = new URL(page.url()).searchParams.get("next");
    expect(next).toBe(`/dev-logs/${id}?page=2&edit=1`);
  });
});
