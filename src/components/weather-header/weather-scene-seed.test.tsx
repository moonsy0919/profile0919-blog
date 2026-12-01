import { act, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockIntersectionObserver, mockMatchMedia } from "./testing";
import type { WeatherPayload } from "./types";
import { WeatherInfo } from "./weather-info";
import { WeatherScene } from "./weather-scene";

vi.mock("next/font/google", () => ({
  Noto_Sans_KR: () => ({ variable: "font-noto" }),
}));

/** 서울 2026-12-01 22:00(밤) = UTC 13:00 */
const NIGHT_MS = Date.UTC(2026, 11, 1, 13, 0, 0);

const payload: WeatherPayload = {
  weather: "rain",
  weatherCode: 61,
  temp: 7,
  high: 10,
  low: 3,
  city: "서울",
  sunrise: Math.floor(Date.UTC(2026, 11, 1, 22, 40) / 1000),
  sunset: Math.floor(Date.UTC(2026, 11, 2, 8, 30) / 1000),
  fetchedAt: Math.floor(NIGHT_MS / 1000),
};

const fetchMock = vi.fn(async () => ({ ok: true, json: async () => payload }));

beforeEach(() => {
  mockMatchMedia(() => false);
  mockIntersectionObserver();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("서버가 넘긴 초기값(시각·날씨)", () => {
  it("서버 HTML이 처음부터 맞는 시간대·날씨·기온을 그린다(낮 하늘이 먼저 보이지 않는다)", () => {
    const html = renderToString(
      <WeatherScene initialNowMs={NIGHT_MS} initialWeather={payload}>
        <WeatherInfo />
      </WeatherScene>,
    );
    expect(html).toContain('data-time="night"');
    expect(html).toContain('data-weather="rain"');
    expect(html).toMatch(/7(<!-- -->)?°/);
    // 날씨를 이미 알고 있으므로 스켈레톤이 없다
    expect(html).not.toContain("animate-pulse");
  });

  it("초기값이 없으면 기존처럼 낮(기본) 하늘과 스켈레톤으로 시작한다", () => {
    const html = renderToString(
      <WeatherScene>
        <WeatherInfo />
      </WeatherScene>,
    );
    expect(html).toContain('data-time="noon"');
    expect(html).toContain("animate-pulse");
  });

  it("날씨를 미리 받았으면 마운트 직후 /api/weather를 다시 요청하지 않는다", async () => {
    render(
      <WeatherScene initialNowMs={NIGHT_MS} initialWeather={payload}>
        <WeatherInfo />
      </WeatherScene>,
    );
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("날씨를 미리 받지 못했으면 마운트 직후 요청한다", async () => {
    render(
      <WeatherScene initialNowMs={NIGHT_MS} initialWeather={null}>
        <WeatherInfo />
      </WeatherScene>,
    );
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
