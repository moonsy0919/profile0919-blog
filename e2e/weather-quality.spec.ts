import { expect, test, type Page } from "@playwright/test";

// Task 024: 날씨 66조합 렌더링과 모바일 레이아웃 이동(CLS)을 점검한다.
// 미리보기(/weather-header)는 개발 서버 전용이고 메인은 실데이터를 읽으므로 CI에서는 건너뛴다.
test.skip(Boolean(process.env.CI), "개발 서버·실데이터 의존이라 로컬 전용");

/** 설정하면 66개 조합의 스크린샷을 이 폴더에 저장한다(시각 확인용, 없으면 저장하지 않는다) */
const SHOT_DIR = process.env.WEATHER_SHOT_DIR;
/** 레이아웃 이동 허용 상한(Core Web Vitals "좋음" 기준 0.1보다 엄격하게 둔다) */
const CLS_LIMIT = 0.02;

/**
 * 페이지에 layout-shift 관찰자를 심고 일정 시간 뒤 누적 점수를 돌려준다.
 * 사용자 입력 직후의 이동은 제외한다(hadRecentInput).
 * @param page Playwright 페이지
 * @param path 이동할 경로
 */
async function measureCls(page: Page, path: string): Promise<number> {
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        };
        if (!shift.hadRecentInput) {
          (window as unknown as { __cls: number }).__cls += shift.value;
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2500);
  return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

test("미리보기에는 날씨 11종 × 시간대 6종 = 66개가 모두 그려진다", async ({
  page,
}) => {
  // 스크린샷 66장을 한 테스트에서 찍으므로 기본 30초로는 모자란다.
  test.setTimeout(180_000);
  await page.goto("/weather-header");
  const scenes = page.locator("[data-weather][data-time]");
  await expect(scenes).toHaveCount(66);

  // 조합이 서로 겹치지 않는지(11 × 6 고유 쌍) 확인한다.
  const pairs = await scenes.evaluateAll((nodes) =>
    nodes.map(
      (n) => `${n.getAttribute("data-weather")}/${n.getAttribute("data-time")}`,
    ),
  );
  expect(new Set(pairs).size).toBe(66);

  if (SHOT_DIR) {
    for (const [index, pair] of pairs.entries()) {
      await scenes.nth(index).screenshot({
        path: `${SHOT_DIR}/${pair.replace("/", "_")}.png`,
        animations: "disabled",
      });
    }
  }
});

test.describe("모바일 레이아웃 이동", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("메인은 로딩 중 레이아웃 이동이 거의 없다", async ({ page }) => {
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
    expect(await measureCls(page, "/")).toBeLessThan(CLS_LIMIT);
  });

  test("날씨 API가 늦게 응답해도 레이아웃 이동이 거의 없다", async ({
    page,
  }) => {
    await page.route("**/api/weather", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.fulfill({ status: 502, json: { error: "unavailable" } });
    });
    expect(await measureCls(page, "/")).toBeLessThan(CLS_LIMIT);
  });
});
