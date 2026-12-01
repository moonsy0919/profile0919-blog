import { siteConfig } from "@/config/site";
import {
  buildWeatherPayload,
  type OpenMeteoResponse,
} from "@/components/weather-header/open-meteo";
import type { WeatherPayload } from "@/components/weather-header/types";

const API_URL = "https://api.open-meteo.com/v1/forecast";
/** 조회 지점: siteConfig.weather(서울 고정) */
const { latitude, longitude, timezone } = siteConfig.weather;
/** 서버 데이터 캐시 시간(초) */
const REVALIDATE_SEC = 1800;
/** API 라우트에서 외부 응답을 기다리는 한도(ms) */
export const API_TIMEOUT_MS = 3000;
/** 페이지 렌더링 중에는 첫 화면을 오래 막지 않도록 짧게 기다린다(ms) */
export const RENDER_TIMEOUT_MS = 800;

/** 현재 날씨와 오늘 최고·최저·일출·일몰을 한 번에 요청하는 주소를 만든다. */
function buildUrl(): URL {
  const url = new URL(API_URL);
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,weather_code",
    daily: "temperature_2m_max,temperature_2m_min,sunrise,sunset",
    timezone,
    timeformat: "unixtime",
    forecast_days: "1",
  }).toString();
  return url;
}

/** Open-Meteo를 호출한다(서버 캐시 30분). 실패하면 상태 코드만 담은 예외를 던진다. */
async function fetchOpenMeteo(timeoutMs: number): Promise<OpenMeteoResponse> {
  const res = await fetch(buildUrl(), {
    next: { revalidate: REVALIDATE_SEC },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  return (await res.json()) as OpenMeteoResponse;
}

/**
 * 서울의 현재 날씨를 정규화해 돌려준다. 실패하면 예외를 던진다.
 * @param timeoutMs 외부 응답을 기다리는 한도(ms)
 */
export async function fetchWeatherPayload(
  timeoutMs: number = API_TIMEOUT_MS,
): Promise<WeatherPayload> {
  const data = await fetchOpenMeteo(timeoutMs);
  return buildWeatherPayload(data, Math.floor(Date.now() / 1000));
}

/**
 * 헤더 첫 화면에 미리 넣을 날씨. 느리거나 실패하면 예외 없이 null을 돌려주고,
 * 그 경우 클라이언트가 기존처럼 /api/weather로 받아 온다.
 */
export async function getInitialWeather(): Promise<WeatherPayload | null> {
  try {
    return await fetchWeatherPayload(RENDER_TIMEOUT_MS);
  } catch {
    return null;
  }
}

/** 시계 갱신 주기(ms). 클라이언트의 useNow와 같은 20초 경계를 쓴다. */
const TICK_MS = 20_000;

/** 서버가 첫 화면에 쓸 현재 시각(ms, 20초 경계로 내림). 클라이언트 hydration 값과 맞춘다. */
export function getInitialNowMs(): number {
  return Math.floor(Date.now() / TICK_MS) * TICK_MS;
}
