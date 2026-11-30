import { expect, test, type Page } from "@playwright/test";
import { hasAdminSessionEnv, loginAsAdmin } from "./helpers/admin-session";
import {
  assertSeedDevLogsIntact,
  cleanupDevLogs,
  countDevLogs,
  E2E_PREFIX,
  seedDevLog,
  snapshotSeedDevLogIds,
} from "./helpers/dev-log-seed";

// 게시한 개발 일기가 읽기 화면(메인 영역·목록·상세·sitemap·게시글 사이드바)에 올바르게 나타나는지 검증한다(Task 022-R).
// 운영 Supabase에 쓰므로 로컬 전용이고, 만든 일기·태그는 `[e2e]` 접두어로 구분해 매 테스트 뒤에 지우며
// 시드 개발 일기는 시작 시점의 id 목록과 같은지 확인한다.
test.skip(Boolean(process.env.CI), "운영 Supabase에 쓰므로 로컬 전용");
test.skip(
  !hasAdminSessionEnv(),
  "관리자 세션·서비스 키용 환경 변수(.env.local)가 필요합니다",
);

const PAGE_SIZE = 4;
const SEARCH = "태그 검색 또는 새 태그 입력";
const mainSection = "section[aria-labelledby='dev-log-heading']";
const listSection = "section[aria-labelledby='dev-log-list-heading']";

/** 테스트마다 다른 짧은 접미어 */
function suffix() {
  return String(Date.now()).slice(-6);
}

/** 게시 폼으로 GitHub URL·새 태그·마크다운 본문을 가진 일기를 만들고 새 일기의 id를 돌려준다 */
async function publishDevLog(
  page: Page,
  input: { title: string; tag: string; github: string },
): Promise<string> {
  await page.goto("/dev-logs/new");
  await page.getByLabel("제목").fill(input.title);
  await page.getByLabel("본문").fill("## 읽기 검증\n\n본문 **굵게** 입니다");
  await page.getByLabel("GitHub URL (선택)").fill(input.github);
  await page.getByPlaceholder(SEARCH).fill(input.tag);
  await page.getByRole("button", { name: "추가" }).click();
  await expect(page.getByLabel(`${input.tag} 태그 제거`)).toBeVisible();
  await page.getByRole("button", { name: "게시", exact: true }).click();
  await expect(page).toHaveURL(/\/dev-logs\/[0-9a-f-]{36}$/);
  return page.url().match(/\/dev-logs\/([0-9a-f-]{36})/)![1];
}

/** 제목으로 카드 하나를 찾는다 */
function cardOf(page: Page, section: string, title: string) {
  return page.locator(`${section} article`).filter({ hasText: title });
}

test.describe("개발 일기 생성물 읽기 검증 (실데이터)", () => {
  let seedIds: string[] = [];

  test.beforeAll(async () => {
    await cleanupDevLogs();
    seedIds = await snapshotSeedDevLogIds();
  });

  test.beforeEach(async ({ context }) => {
    await loginAsAdmin(context);
  });

  test.afterEach(async () => {
    await cleanupDevLogs();
    await assertSeedDevLogsIntact(seedIds);
  });

  test("게시한 일기가 상세·메인 영역·목록·사이드바·sitemap에 맞게 나타난다", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const key = suffix();
    const title = `${E2E_PREFIX} 읽기 ${key}`;
    const tag = `${E2E_PREFIX}R${key}`;
    const github = `https://github.com/example/e2e-read-${key}`;
    const before = await countDevLogs();
    let id = "";

    await test.step("게시 → 상세: 본문·태그 칩(표시 전용)·GitHub 링크", async () => {
      id = await publishDevLog(page, { title, tag, github });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(
        page.getByRole("heading", { name: "읽기 검증" }),
      ).toBeVisible();
      await expect(page.locator("strong", { hasText: "굵게" })).toBeVisible();
      const tags = page.getByRole("list", { name: "태그" });
      await expect(tags).toContainText(tag);
      await expect(tags.locator("a")).toHaveCount(0);
      const link = page.getByRole("link", { name: "GitHub 저장소 열기" });
      await expect(link).toHaveAttribute("href", github);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });

    await test.step("메인 영역: 4개 유지, 첫 카드가 새 일기, 요약에 마크다운 기호 없음", async () => {
      await page.goto("/");
      const cards = page.locator(`${mainSection} article`);
      await expect(cards).toHaveCount(PAGE_SIZE);
      const first = cards.first();
      await expect(first).toContainText(title);
      await expect(first).toContainText("굵게");
      await expect(first).not.toContainText("**");
      await expect(first).not.toContainText("##");
      const link = first.getByRole("link", { name: "GitHub 저장소 열기" });
      await expect(link).toHaveAttribute("href", github);
      await expect(link).toHaveAttribute("target", "_blank");
    });

    await test.step("목록: 첫 카드가 새 일기이고 페이지 수는 올림(전체/4)이다", async () => {
      await page.goto("/dev-logs");
      await expect(
        page.locator(`${listSection} article`).first(),
      ).toContainText(title);
      const lastPage = Math.ceil((before + 1) / PAGE_SIZE);
      const nav = page.getByRole("navigation", { name: "페이지 이동" });
      await expect(
        nav.getByRole("link", { name: String(lastPage), exact: true }),
      ).toBeVisible();
      await expect(nav.locator("[aria-current='page']")).toHaveText("1");
    });

    await test.step("게시글 사이드바에는 개발 일기에만 붙은 태그가 나오지 않는다", async () => {
      await page.goto("/");
      const nav = page.getByRole("navigation", { name: "태그" });
      await expect(nav.getByRole("link", { name: /^전체 보기/ })).toBeVisible();
      await expect(nav.getByText(tag)).toHaveCount(0);
    });

    await test.step("sitemap에 상세 주소가 들어 있다", async () => {
      const body = await (await page.request.get("/sitemap.xml")).text();
      expect(body).toMatch(new RegExp(`/dev-logs/${id}</loc>`));
    });
  });

  test("GitHub 링크·태그가 있는 카드와 없는 카드가 모두 맞게 보인다", async ({
    page,
  }) => {
    const key = suffix();
    const withTitle = `${E2E_PREFIX} 링크있음 ${key}`;
    const withoutTitle = `${E2E_PREFIX} 링크없음 ${key}`;
    const github = `https://github.com/example/e2e-card-${key}`;
    const tagNames = [`${E2E_PREFIX}CardA${key}`, `${E2E_PREFIX}CardB${key}`];
    await seedDevLog({ title: withoutTitle });
    const withId = await seedDevLog({
      title: withTitle,
      githubUrl: github,
      tagNames,
    });

    await page.goto("/dev-logs");
    const withCard = cardOf(page, listSection, withTitle);
    const withoutCard = cardOf(page, listSection, withoutTitle);

    const link = withCard.getByRole("link", { name: "GitHub 저장소 열기" });
    await expect(link).toHaveAttribute("href", github);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(withCard.getByRole("list", { name: "태그" })).toContainText(
      tagNames[0],
    );
    await expect(
      withoutCard.getByRole("link", { name: "GitHub 저장소 열기" }),
    ).toHaveCount(0);
    await expect(withoutCard.getByRole("list", { name: "태그" })).toHaveCount(
      0,
    );
    // GitHub 링크가 카드 전체 링크 안에 중첩되지 않는다
    await expect(page.locator("article a a")).toHaveCount(0);

    // GitHub 링크를 제외한 카드 어디를 눌러도 상세로 이동한다
    await withoutCard.click();
    await expect(page).toHaveURL(/\/dev-logs\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      withoutTitle,
    );
    await expect(
      page.getByRole("link", { name: "GitHub 저장소 열기" }),
    ).toHaveCount(0);
    await expect(page.getByRole("list", { name: "태그" })).toHaveCount(0);

    await page.goto(`/dev-logs/${withId}`);
    await expect(page.getByRole("list", { name: "태그" })).toContainText(
      tagNames[1],
    );
  });

  test("가장 오래된 일기는 마지막 페이지에 있는 만큼만 보이고 [목록으로]가 page를 복원한다", async ({
    page,
  }) => {
    const title = `${E2E_PREFIX} 오래됨 ${suffix()}`;
    await seedDevLog({ title, createdAt: "2000-01-01T00:00:00Z" });
    const total = await countDevLogs();
    const lastPage = Math.ceil(total / PAGE_SIZE);
    const lastCount = total % PAGE_SIZE || PAGE_SIZE;
    expect(lastPage, "마지막 페이지가 2 이상이어야 합니다").toBeGreaterThan(1);

    await test.step("마지막 페이지는 4개 미만이면 있는 만큼만, 앞 페이지는 4개다", async () => {
      await page.goto("/dev-logs");
      await expect(page.locator(`${listSection} article`)).toHaveCount(
        PAGE_SIZE,
      );
      await page.goto(`/dev-logs?page=${lastPage}`);
      const cards = page.locator(`${listSection} article`);
      await expect(cards).toHaveCount(lastCount);
      await expect(cards.last()).toContainText(title);
    });

    await test.step("범위를 벗어난 page는 마지막 페이지로 보정된다", async () => {
      await page.goto("/dev-logs?page=99");
      await expect(page.locator(`${listSection} article`)).toHaveCount(
        lastCount,
      );
      await expect(
        page
          .getByRole("navigation", { name: "페이지 이동" })
          .locator("[aria-current='page']"),
      ).toHaveText(String(lastPage));
    });

    await test.step("상세로 갔다 오면 page가 복원된다", async () => {
      await page.goto(`/dev-logs?page=${lastPage}`);
      await page
        .locator(`${listSection} article`)
        .last()
        .getByRole("link", { name: title })
        .click();
      await expect(page).toHaveURL(
        new RegExp(`/dev-logs/[0-9a-f-]{36}\\?page=${lastPage}$`),
      );
      await page.getByRole("link", { name: "목록으로" }).click();
      await expect(page).toHaveURL(`/dev-logs?page=${lastPage}`);
    });
  });
});
