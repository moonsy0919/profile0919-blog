import { expect, test, type Page } from "@playwright/test";

/**
 * 프로덕션에서 404로 닫혀야 하는 더미 기반 경로 (개발 서버에서는 열려 있다).
 * /login은 Task 016, /posts/[slug]·/dev-logs·/dev-logs/[id] 읽기 모드는 Task 018·019, /posts/new는 Task 021-C, 게시글 ?edit=1은 Task 021-U, /dev-logs/new는 Task 022-C에서 열었으므로 제외한다
 * (/posts/new·/dev-logs/new·?edit=1의 비관리자 로그인 리디렉션은 post-create·dev-log-create·post-edit.spec.ts가 검증한다.
 * 둘 다 DB를 읽으므로 Supabase 환경 변수가 없는 CI에서는 검증하지 않는다).
 * 수정 모드(?edit=1)는 DB를 읽기 전에 404가 되므로 Supabase 없이도 검증된다.
 */
const gatedPaths = [
  "/dev-logs/05aa8f8a-6ae7-4fb2-ba57-c4983f7c5da3?edit=1",
  "/profile/edit",
  "/weather-header",
];

/** 404 화면이 헤더와 main을 각각 하나만 그리는지(압축형) 확인한다. 그룹 레이아웃과 404가 헤더를 중복해서 그리던 버그의 회귀 방지 */
async function expectSingleCompactShell(page: Page) {
  await expect(page.locator("header")).toHaveCount(1);
  await expect(page.locator("header")).toHaveAttribute(
    "data-header-variant",
    "compact",
  );
  await expect(page.locator("main")).toHaveCount(1);
}

test("홈페이지가 렌더링된다", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Profile0919/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("/posts는 쿼리를 유지한 채 메인으로 임시 리디렉션된다", async ({
  page,
  request,
}) => {
  const redirect = await request.get("/posts?tag=react&page=2", {
    maxRedirects: 0,
  });
  expect(redirect.status()).toBe(307);
  expect(redirect.headers()["location"]).toBe("/?tag=react&page=2");

  await page.goto("/posts");
  await expect(page).toHaveURL(/\/$/);
});

test("테마 토글이 다크 모드를 켜고 끈다", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const html = page.locator("html");
  await page.getByRole("button", { name: "테마 전환" }).click();
  await expect(html).toHaveClass(/dark/);
  await page.getByRole("button", { name: "테마 전환" }).click();
  await expect(html).not.toHaveClass(/dark/);
});

test("존재하지 않는 경로는 404 페이지를 보여준다", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "페이지를 찾을 수 없습니다" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "홈으로 돌아가기" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("메인은 확장형, 404는 압축형 헤더를 하나만 렌더링한다", async ({
  page,
}) => {
  await page.goto("/");
  const mainHeader = page.locator("header");
  await expect(mainHeader).toHaveCount(1);
  await expect(mainHeader).toHaveAttribute("data-header-variant", "expanded");

  await page.goto("/does-not-exist");
  const notFoundHeader = page.locator("header");
  await expect(notFoundHeader).toHaveCount(1);
  await expect(notFoundHeader).toHaveAttribute(
    "data-header-variant",
    "compact",
  );
  await expect(page.locator("main")).toHaveCount(1);
});

test("헤더는 main 밖에 있고 메뉴 네비게이션과 푸터가 없다", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.locator("main header")).toHaveCount(0);
  // 본문의 태그·페이지 이동 nav는 허용하고, 헤더에 메뉴 네비게이션이 없는지만 본다
  await expect(page.getByRole("banner").getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
});

test("프로필은 메인 헤더에만 있고 방문자 HTML에는 관리 버튼이 없다([로그인]만 보인다)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("header-profile")).toBeVisible();
  await page.goto("/does-not-exist");
  await expect(page.getByTestId("header-profile")).toHaveCount(0);

  // 서버가 내려준 HTML 중 헤더 영역만 검사한다(본문은 검사 대상이 아니다).
  const html = await (await page.request.get("/")).text();
  const headerHtml = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
  expect(headerHtml).not.toBe("");
  expect(headerHtml).toContain("로그인");
  for (const text of ["작성", "로그아웃", "/posts/new", "/profile/edit"]) {
    expect(headerHtml).not.toContain(text);
  }
});

/** 날씨 API를 고정 응답으로 바꿔 네트워크 상태와 무관하게 확장형 헤더를 검증한다 */
async function mockWeather(page: import("@playwright/test").Page) {
  await page.route("**/api/weather", (route) =>
    route.fulfill({
      json: {
        weather: "clear",
        weatherCode: 0,
        temp: 20,
        high: 24,
        low: 14,
        city: "서울",
        sunrise: 1_760_000_000,
        sunset: 1_760_040_000,
        fetchedAt: 1_760_000_000,
      },
    }),
  );
}

test("메인 헤더에는 Open-Meteo 출처 링크가 있고 압축형에는 없다", async ({
  page,
}) => {
  await mockWeather(page);
  await page.goto("/");
  const credit = page.getByRole("link", {
    name: "Weather data by Open-Meteo.com",
  });
  await expect(credit).toBeVisible();
  await expect(credit).toHaveAttribute("href", "https://open-meteo.com/");
  await expect(credit).toHaveAttribute("rel", /noopener/);

  await page.goto("/does-not-exist");
  await expect(
    page.getByRole("link", { name: "Weather data by Open-Meteo.com" }),
  ).toHaveCount(0);
});

test("날씨 API는 메인에서만 호출되고 압축형 페이지에서는 호출되지 않는다", async ({
  page,
}) => {
  const calls: string[] = [];
  await mockWeather(page);
  page.on("request", (request) => {
    if (request.url().includes("/api/weather")) calls.push(request.url());
  });

  await page.goto("/");
  await expect.poll(() => calls.length).toBeGreaterThan(0);

  calls.length = 0;
  await page.goto("/does-not-exist");
  await page.waitForLoadState("networkidle");
  expect(calls).toHaveLength(0);
});

test("robots.txt와 sitemap.xml을 제공하고 닫힌 경로는 사이트맵에 없다", async ({
  request,
}) => {
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain("Sitemap:");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const body = await sitemap.text();
  for (const closedPath of [
    "/posts",
    "/login",
    "/dev-logs/new",
    "/api/weather",
    "/weather-header",
  ]) {
    // 글·개발 일기 상세(/posts/<slug>)는 열려 있어 포함되므로 닫힌 경로 자체(<loc>의 끝)만 확인한다
    expect(body).not.toMatch(new RegExp(`${closedPath}</loc>`));
  }
});

test("/api/weather 응답에는 Set-Cookie가 붙지 않는다", async ({ request }) => {
  const response = await request.get("/api/weather");
  // 외부 API 상태와 무관하게(200/502 모두) 쿠키는 설정되지 않아야 한다.
  expect([200, 502]).toContain(response.status());
  expect(response.headers()["set-cookie"]).toBeUndefined();
});

test("/login은 공개되어 있고 로그인 폼이 보인다", async ({ page, request }) => {
  expect((await request.get("/login")).status()).toBe(200);
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "로그인" })).toBeVisible();
  await expect(page.getByLabel("아이디(이메일)")).toBeVisible();
});

// DB와 무관하게 검증되는 개발 일기 읽기 경로. 실데이터 검증은 main-page·post-detail 스펙(로컬 전용)에서 한다.
test("uuid 형식이 아닌 개발 일기 id는 DB 없이 HTTP 404다", async ({ page }) => {
  const response = await page.goto("/dev-logs/1");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "페이지를 찾을 수 없습니다" }),
  ).toBeVisible();
  // (site) 그룹 안의 404도 헤더·main이 하나씩이어야 한다
  await expectSingleCompactShell(page);
});

test("/dev-logs는 프로덕션에도 열려 있어 404가 아니다", async ({ request }) => {
  const response = await request.get("/dev-logs");
  expect(response.status()).not.toBe(404);
});

test.describe("더미 게이트 (프로덕션 빌드 전용)", () => {
  test.skip(
    !process.env.CI,
    "개발 서버에서는 더미 경로가 열려 있어 프로덕션 빌드(CI)에서만 검증한다",
  );

  for (const path of gatedPaths) {
    test(`${path} 는 HTTP 404를 반환한다`, async ({ page, request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(404);

      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: "페이지를 찾을 수 없습니다" }),
      ).toBeVisible();
    });
  }
});
