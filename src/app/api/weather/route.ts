import { fetchWeatherPayload } from "@/lib/weather/fetch-weather";

/**
 * CDN 캐시 정책: 10분 동안 신선하게 두고, 그 뒤 1시간까지는 오래된 값을 먼저 주면서 뒤에서 갱신한다.
 * 브라우저는 매번 CDN에 확인(max-age=0)하므로 사이트 방문마다 함수가 실행되지 않는다.
 */
const CACHE_CONTROL =
  "public, max-age=0, s-maxage=600, stale-while-revalidate=3600";

function errorResponse(message: string, status: number) {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

/** GET /api/weather — 서울의 현재 날씨와 오늘 최고/최저를 정규화해 돌려준다. */
export async function GET() {
  try {
    const payload = await fetchWeatherPayload();
    return Response.json(payload, {
      headers: { "Cache-Control": CACHE_CONTROL },
    });
  } catch (error) {
    console.error(
      "[api/weather]",
      error instanceof Error ? error.message : error,
    );
    return errorResponse("날씨 정보를 가져오지 못했어요", 502);
  }
}
