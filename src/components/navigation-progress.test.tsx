import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NavigationProgress,
  isInternalNavigation,
} from "./navigation-progress";

let pathname = "/";
let search = "";

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}));

beforeEach(() => {
  vi.useFakeTimers();
  pathname = "/";
  search = "";
});

afterEach(() => {
  document.removeEventListener("click", preventNavigation);
  vi.useRealTimers();
});

/** 문서 레벨의 기본 동작 방지 리스너: 컴포넌트의 리스너보다 나중에 달아 jsdom의 실제 이동 시도만 막는다. */
const preventNavigation = (event: Event) => event.preventDefault();

/** 테스트용 링크와 막대를 함께 그린다. */
function renderWithLink(props: Record<string, string> = {}) {
  /** 매번 새 element를 만들어야 rerender가 실제로 다시 그린다 */
  const makeTree = () => (
    <>
      <NavigationProgress />
      <a href="/elsewhere" data-testid="link" {...props}>
        이동
      </a>
    </>
  );
  const view = render(makeTree());
  document.addEventListener("click", preventNavigation);
  return {
    link: screen.getByTestId("link"),
    rerender: () => view.rerender(makeTree()),
  };
}

/** 클릭 이벤트를 만든다(preventDefault는 막대 판단과 무관하게 호출되지 않도록 문서 리스너가 먼저 본다). */
function click(link: HTMLElement, init: MouseEventInit = {}) {
  fireEvent.click(link, { button: 0, ...init });
}

describe("isInternalNavigation", () => {
  const here = window.location;
  const plain = {
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
  };
  const anchor = (href: string, attrs: Record<string, string> = {}) => {
    const a = document.createElement("a");
    a.setAttribute("href", href);
    Object.entries(attrs).forEach(([k, v]) => a.setAttribute(k, v));
    return a;
  };

  it("같은 사이트의 다른 경로는 이동이다", () => {
    expect(isInternalNavigation(plain, anchor("/dev-logs"), here)).toBe(true);
    expect(isInternalNavigation(plain, anchor("/?tag=a"), here)).toBe(true);
  });

  it("외부 주소·새 탭·다운로드·같은 주소·수식 키는 이동이 아니다", () => {
    expect(
      isInternalNavigation(plain, anchor("https://other.com/"), here),
    ).toBe(false);
    expect(
      isInternalNavigation(plain, anchor("/a", { target: "_blank" }), here),
    ).toBe(false);
    expect(
      isInternalNavigation(plain, anchor("/a", { download: "" }), here),
    ).toBe(false);
    expect(isInternalNavigation(plain, anchor("/"), here)).toBe(false);
    expect(
      isInternalNavigation({ ...plain, metaKey: true }, anchor("/a"), here),
    ).toBe(false);
    expect(
      isInternalNavigation({ ...plain, button: 1 }, anchor("/a"), here),
    ).toBe(false);
    expect(isInternalNavigation(plain, null, here)).toBe(false);
  });
});

describe("NavigationProgress", () => {
  it("처음에는 아무것도 그리지 않는다", () => {
    render(<NavigationProgress />);
    expect(screen.queryByTestId("navigation-progress")).toBeNull();
  });

  it("빨리 끝나는 이동에는 막대를 보이지 않는다", () => {
    const { link, rerender } = renderWithLink();
    click(link);
    act(() => void vi.advanceTimersByTime(50));
    pathname = "/dev-logs";
    rerender();
    act(() => void vi.advanceTimersByTime(500));
    expect(screen.queryByTestId("navigation-progress")).toBeNull();
  });

  it("이동이 길어지면 막대를 보이고, 주소가 바뀌면 끝낸 뒤 거둔다", () => {
    const { link, rerender } = renderWithLink();
    click(link);
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.getByTestId("navigation-progress").dataset.phase).toBe(
      "loading",
    );

    pathname = "/dev-logs";
    rerender();
    expect(screen.getByTestId("navigation-progress").dataset.phase).toBe(
      "done",
    );
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.queryByTestId("navigation-progress")).toBeNull();
  });

  it("쿼리만 바뀌는 이동(태그·페이지)도 끝으로 본다", () => {
    const { link, rerender } = renderWithLink({ href: "/?tag=a" });
    click(link);
    act(() => void vi.advanceTimersByTime(200));
    search = "tag=a";
    rerender();
    expect(screen.getByTestId("navigation-progress").dataset.phase).toBe(
      "done",
    );
  });

  it("이동이 끝나지 않아도 한도가 지나면 막대를 거둔다", () => {
    const { link } = renderWithLink();
    click(link);
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.getByTestId("navigation-progress")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(10_000));
    expect(screen.queryByTestId("navigation-progress")).toBeNull();
  });

  it("next/link처럼 앵커가 클릭 기본 동작을 먼저 막아도 이동으로 본다", () => {
    const { link } = renderWithLink();
    link.addEventListener("click", (event) => event.preventDefault());
    click(link);
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.getByTestId("navigation-progress").dataset.phase).toBe(
      "loading",
    );
  });

  it("외부 링크 클릭에는 반응하지 않는다", () => {
    const { link } = renderWithLink({ href: "https://other.com/" });
    click(link);
    act(() => void vi.advanceTimersByTime(500));
    expect(screen.queryByTestId("navigation-progress")).toBeNull();
  });
});
