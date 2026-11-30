import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SectionErrorBoundary } from "./section-error-boundary";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

let shouldThrow = true;

/** shouldThrow가 true인 동안 렌더 오류를 내는 테스트용 자식 */
function Child() {
  if (shouldThrow) throw new Error("boom");
  return <p>정상 영역</p>;
}

beforeEach(() => {
  shouldThrow = true;
  refresh.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("SectionErrorBoundary", () => {
  it("오류가 나면 영역 이름이 든 안내와 [다시 시도]를 보인다", () => {
    render(
      <SectionErrorBoundary label="게시글">
        <Child />
      </SectionErrorBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "게시글을(를) 불러오지 못했습니다",
    );
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeTruthy();
  });

  it("[다시 시도]는 서버 데이터를 새로 받고(router.refresh) 영역을 다시 그린다", () => {
    render(
      <SectionErrorBoundary label="게시글">
        <Child />
      </SectionErrorBoundary>,
    );
    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByText("정상 영역")).toBeTruthy();
  });

  it("오류가 없으면 자식을 그대로 보인다", () => {
    shouldThrow = false;
    render(
      <SectionErrorBoundary label="게시글">
        <Child />
      </SectionErrorBoundary>,
    );
    expect(screen.getByText("정상 영역")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
