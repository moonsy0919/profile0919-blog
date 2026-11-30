import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DevLog } from "@/lib/data";

const { getDevLogs, getViewer } = vi.hoisted(() => ({
  getDevLogs: vi.fn(),
  getViewer: vi.fn(),
}));
vi.mock("@/lib/data", () => ({ getDevLogs, getViewer }));

import { DevLogListSection } from "./dev-log-list-section";

/** 번호만 다른 개발 일기를 count개 만든다 */
function makeDevLogs(count: number): DevLog[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `d${index}`,
    title: `일기 ${index}`,
    content: "본문",
    thumbnailUrl: null,
    githubUrl: null,
    tags: [],
    createdAt: "2026-10-20T03:00:00.000Z",
    updatedAt: "2026-10-20T03:00:00.000Z",
  }));
}

type Result = { shown: number; total: number; page: number };

/**
 * 조회 결과를 정해 async 서버 컴포넌트를 직접 호출하고, 돌려받은 JSX를 렌더링한다.
 * @param result 이 페이지에 보일 개수·전체 개수·보정된 페이지
 * @param requestedPage 요청한 page (범위를 벗어나도 조회 결과의 page가 쓰인다)
 * @param isAdmin 관리자 여부
 */
async function renderList(result: Result, requestedPage = 1, isAdmin = false) {
  getDevLogs.mockResolvedValue({
    items: makeDevLogs(result.shown),
    total: result.total,
    page: result.page,
    pageSize: 4,
  });
  getViewer.mockResolvedValue({ isAdmin });
  return render(await DevLogListSection({ page: requestedPage }));
}

describe("DevLogListSection (개발 일기 목록)", () => {
  beforeEach(() => {
    getDevLogs.mockReset();
    getViewer.mockReset();
  });

  it("요청한 page로 조회한다", async () => {
    await renderList({ shown: 4, total: 6, page: 1 }, 2);
    expect(getDevLogs).toHaveBeenCalledWith({ page: 2 });
  });

  it("개발 일기가 없으면 빈 상태 문구만 보이고 페이지 번호는 없다", async () => {
    await renderList({ shown: 0, total: 0, page: 1 });
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByText("아직 작성된 개발 일기가 없습니다")).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "페이지 이동" }),
    ).toBeNull();
  });

  it("앞 페이지는 4개를 보이고 페이지 번호를 그린다", async () => {
    await renderList({ shown: 4, total: 6, page: 1 });
    expect(screen.getAllByRole("article")).toHaveLength(4);
    const nav = screen.getByRole("navigation", { name: "페이지 이동" });
    expect(within(nav).getByRole("link", { name: "2" })).toBeTruthy();
  });

  it("마지막 페이지는 4개 미만이면 있는 만큼만 보이고 카드 링크에 page가 실린다", async () => {
    await renderList({ shown: 2, total: 6, page: 2 });
    expect(screen.getAllByRole("article")).toHaveLength(2);
    for (const link of screen.getAllByRole("link", { name: /^일기 / })) {
      expect(link.getAttribute("href")).toMatch(/\?page=2$/);
    }
    const nav = screen.getByRole("navigation", { name: "페이지 이동" });
    expect(nav.querySelector("[aria-current='page']")?.textContent).toBe("2");
  });

  it("범위를 벗어난 page를 요청해도 조회 결과의 보정된 page를 쓴다", async () => {
    await renderList({ shown: 2, total: 6, page: 2 }, 99);
    const nav = screen.getByRole("navigation", { name: "페이지 이동" });
    expect(nav.querySelector("[aria-current='page']")?.textContent).toBe("2");
    for (const link of screen.getAllByRole("link", { name: /^일기 / })) {
      expect(link.getAttribute("href")).toMatch(/\?page=2$/);
    }
  });

  it("[게시]는 관리자에게만 보인다", async () => {
    const visitor = await renderList({ shown: 2, total: 2, page: 1 });
    expect(screen.queryByRole("link", { name: "게시" })).toBeNull();
    visitor.unmount();

    await renderList({ shown: 2, total: 2, page: 1 }, 1, true);
    expect(
      screen.getByRole("link", { name: "게시" }).getAttribute("href"),
    ).toBe("/dev-logs/new");
  });
});
