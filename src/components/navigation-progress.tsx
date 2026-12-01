"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** 이 시간(ms)보다 빨리 끝나는 이동에는 막대를 보이지 않는다(깜빡임 방지) */
const SHOW_DELAY_MS = 120;
/** 이동이 끝나지 않아도 막대를 거두는 한도(ms). 취소·오류로 영영 남지 않게 한다 */
const GIVE_UP_MS = 10_000;

type Phase = "idle" | "loading" | "done";

/**
 * 클릭한 앵커가 같은 사이트 안의 다른 화면으로 가는 이동인지 판별한다.
 * 새 탭·수식 키·다운로드·해시 이동·같은 주소는 이동으로 보지 않는다.
 * `defaultPrevented`는 보지 않는다: next/link가 클라이언트 이동을 위해 클릭 기본 동작을 먼저 막기 때문이다.
 * @returns 이동이면 true
 */
export function isInternalNavigation(
  event: Pick<
    MouseEvent,
    "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
  >,
  anchor: HTMLAnchorElement | null,
  current: Location,
): boolean {
  if (!anchor || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  const url = new URL(anchor.href, current.href);
  if (url.origin !== current.origin) return false;
  const samePage =
    url.pathname === current.pathname && url.search === current.search;
  return !samePage;
}

/**
 * 페이지 이동 중 화면 위쪽에 얇은 진행 막대를 보인다.
 * 동적 페이지는 서버 응답을 기다리는 동안 화면이 그대로라 눌렀는지 알기 어렵다. `loading.tsx`는
 * HTTP 404 상태 코드를 지키려고 두지 않으므로, 링크 클릭을 감지해 이동이 끝날 때(주소 변경)까지 표시한다.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  // 링크 클릭 → 짧은 이동은 건너뛰고, 길어지면 막대를 보인다.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a") ?? null;
      if (!isInternalNavigation(event, anchor, window.location)) return;
      clearTimers();
      timers.current.push(
        setTimeout(() => setPhase("loading"), SHOW_DELAY_MS),
        setTimeout(() => setPhase("idle"), GIVE_UP_MS),
      );
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      clearTimers();
    };
  }, []);

  // 주소가 바뀌면 이동이 끝난 것이다. 효과 안에서 상태를 바꾸지 않고 렌더 중 이전 주소와 비교해 갱신한다.
  const locationKey = `${pathname}?${search}`;
  const [seenKey, setSeenKey] = useState(locationKey);
  if (seenKey !== locationKey) {
    setSeenKey(locationKey);
    setPhase((prev) => (prev === "loading" ? "done" : "idle"));
  }
  // 이동이 끝났으니 대기 중인 표시·포기 타이머를 거둔다.
  useEffect(() => clearTimers, [locationKey]);

  // 끝난 막대는 가득 찬 뒤 잠시 두었다가 거둔다.
  useEffect(() => {
    if (phase !== "done") return;
    const timer = setTimeout(() => setPhase("idle"), 250);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === "idle") return null;
  return (
    <div
      aria-hidden="true"
      data-testid="navigation-progress"
      data-phase={phase}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5"
    >
      <div
        className={
          phase === "loading"
            ? "h-full w-4/5 bg-primary transition-[width] duration-[8000ms] ease-out motion-reduce:transition-none"
            : "h-full w-full bg-primary opacity-0 transition-[width,opacity] duration-200 motion-reduce:transition-none"
        }
      />
    </div>
  );
}
