import { HeaderView, type HeaderVariant } from "@/components/header-view";
import { WeatherCredit } from "@/components/weather-header/weather-credit";
import { WeatherInfo } from "@/components/weather-header/weather-info";
import { WeatherScene } from "@/components/weather-header/weather-scene";
import { getProfile, getViewer } from "@/lib/data";
import {
  getInitialNowMs,
  getInitialWeather,
} from "@/lib/weather/fetch-weather";
import { resolveHeaderProfile, type HeaderProfile } from "@/lib/header-profile";

export type { HeaderVariant };

/**
 * 헤더에 표시할 프로필을 조회한다. 프로필은 확장형에서만 쓰므로 압축형은 조회하지 않는다.
 * DB(profiles) 값을 쓰고, 행이 없거나 조회에 실패하면 siteConfig 기본값으로 대체한다.
 */
async function loadHeaderProfile(
  variant: HeaderVariant,
): Promise<HeaderProfile | null> {
  if (variant !== "expanded") return null;
  return resolveHeaderProfile(await getProfile());
}

/**
 * 사이트 공통 상단 헤더(서버 컴포넌트): 뷰어와 프로필을 조회해 HeaderView에 넘긴다.
 * 날씨 하늘(WeatherScene)은 확장형에서만 넘기므로 압축형과 오류 화면은 날씨 코드를 가져오지 않는다.
 * @param variant 헤더 종류 (기본 compact)
 */
export async function Header({
  variant = "compact",
}: {
  variant?: HeaderVariant;
}) {
  const expanded = variant === "expanded";
  // 확장형은 시각·날씨를 서버에서 미리 정해 첫 화면부터 맞는 하늘을 그린다(밝은 하늘이 번쩍이다 바뀌는 현상 방지)
  const [viewer, profile, initialWeather] = await Promise.all([
    getViewer(),
    loadHeaderProfile(variant),
    expanded ? getInitialWeather() : null,
  ]);

  return (
    <HeaderView
      variant={variant}
      isAdmin={viewer.isAdmin}
      profile={profile}
      Sky={expanded ? WeatherScene : undefined}
      skySeed={
        expanded
          ? { initialNowMs: getInitialNowMs(), initialWeather }
          : undefined
      }
      skySlot={
        expanded ? (
          <>
            <WeatherInfo className="min-h-[136px] pt-4 pb-2" />
            <WeatherCredit />
          </>
        ) : null
      }
    />
  );
}
