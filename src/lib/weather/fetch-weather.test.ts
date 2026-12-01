import { afterEach, describe, expect, it, vi } from "vitest";
import { getInitialNowMs, getInitialWeather } from "./fetch-weather";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("getInitialWeather", () => {
  it("외부 API가 실패하면 예외 없이 null을 돌려준다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 500 })),
    );
    await expect(getInitialWeather()).resolves.toBeNull();
  });

  it("네트워크 오류·시간 초과여도 null이다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("timeout");
      }),
    );
    await expect(getInitialWeather()).resolves.toBeNull();
  });

  it("정상 응답은 정규화한 날씨를 돌려준다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          current: { temperature_2m: 4.4, weather_code: 0 },
          daily: {
            temperature_2m_max: [12],
            temperature_2m_min: [3],
            sunrise: [1796077657],
            sunset: [1796112844],
          },
        }),
      })),
    );
    const payload = await getInitialWeather();
    expect(payload).toMatchObject({ weather: "clear", temp: 4, high: 12 });
  });
});

describe("getInitialNowMs", () => {
  it("20초 경계로 내려 클라이언트 시계 값과 맞춘다", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T13:00:37.500Z"));
    expect(getInitialNowMs()).toBe(Date.parse("2026-12-01T13:00:20.000Z"));
  });
});
