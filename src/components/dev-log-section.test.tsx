import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DevLog } from "@/lib/data";

const { getDevLogs, getViewer } = vi.hoisted(() => ({
  getDevLogs: vi.fn(),
  getViewer: vi.fn(),
}));
vi.mock("@/lib/data", () => ({ getDevLogs, getViewer }));

import { DevLogSection } from "./dev-log-section";

/** 번호만 다른 개발 일기를 count개 만든다 */
function makeDevLogs(count: number): DevLog[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `d${index}`,
    title: `일기 ${index}`,
    content: "본문",
    thumbnailUrl: null,
    githubUrl: index % 2 === 0 ? "https://github.com/example/blog" : null,
    tags: [],
    createdAt: "2026-10-20T03:00:00.000Z",
    updatedAt: "2026-10-20T03:00:00.000Z",
  }));
}

/**
 * 조회 결과를 정해 async 서버 컴포넌트를 직접 호출하고, 돌려받은 JSX를 렌더링한다.
 * (async Server Component는 Vitest가 렌더하지 못하므로 데이터 계층을 모킹해 JSX를 먼저 얻는다)
 */
async function renderSection(count: number, isAdmin = false) {
  getDevLogs.mockResolvedValue({
    items: makeDevLogs(count),
    total: count,
    page: 1,
    pageSize: 4,
  });
  getViewer.mockResolvedValue({ isAdmin });
  return render(await DevLogSection());
}

describe("DevLogSection (메인 개발 일기 영역)", () => {
  beforeEach(() => {
    getDevLogs.mockReset();
    getViewer.mockReset();
  });

  it("1페이지만 조회한다", async () => {
    await renderSection(4);
    expect(getDevLogs).toHaveBeenCalledWith({ page: 1 });
  });

  it("개발 일기가 없으면 카드 없이 빈 상태 문구를 보인다", async () => {
    await renderSection(0);
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByText("아직 작성된 개발 일기가 없습니다")).toBeTruthy();
  });

  it("4개 미만이면 있는 만큼만 보인다", async () => {
    await renderSection(2);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.queryByText("아직 작성된 개발 일기가 없습니다")).toBeNull();
  });

  it("4개면 4개를 모두 보인다", async () => {
    await renderSection(4);
    expect(screen.getAllByRole("article")).toHaveLength(4);
  });

  it("GitHub 주소가 있는 카드에만 GitHub 링크가 있다", async () => {
    await renderSection(2);
    // makeDevLogs: 짝수 번호만 GitHub 주소를 가진다
    expect(
      screen.getAllByRole("link", { name: "GitHub 저장소 열기" }),
    ).toHaveLength(1);
  });

  it("영역 제목이 개발 일기 목록으로 링크된다", async () => {
    await renderSection(2);
    expect(
      screen.getByRole("link", { name: "개발 일기" }).getAttribute("href"),
    ).toBe("/dev-logs");
  });

  it("[게시]는 관리자에게만 보이고 빈 상태에서도 같다", async () => {
    for (const count of [0, 2]) {
      const visitor = await renderSection(count, false);
      expect(screen.queryByRole("link", { name: "게시" })).toBeNull();
      visitor.unmount();

      const admin = await renderSection(count, true);
      expect(
        screen.getByRole("link", { name: "게시" }).getAttribute("href"),
      ).toBe("/dev-logs/new");
      admin.unmount();
    }
  });
});
