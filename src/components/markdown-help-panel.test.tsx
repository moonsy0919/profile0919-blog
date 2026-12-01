import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MARKDOWN_HELP_GROUPS } from "@/lib/markdown-help";
import { MarkdownHelpPanel } from "./markdown-help-panel";

describe("MarkdownHelpPanel", () => {
  it("이름 있는 보조 영역(aside)으로 그려진다", () => {
    render(<MarkdownHelpPanel />);
    expect(
      screen.getByRole("complementary", { name: "마크다운 작성 도움말" }),
    ).toBeTruthy();
  });

  it("모든 묶음 제목과 항목 예시를 보여 준다", () => {
    render(<MarkdownHelpPanel />);
    for (const group of MARKDOWN_HELP_GROUPS) {
      expect(
        screen.getByRole("heading", { level: 4, name: group.title }),
      ).toBeTruthy();
      for (const item of group.items) {
        expect(screen.getByText(item.label)).toBeTruthy();
        expect(screen.getByText(item.description)).toBeTruthy();
      }
    }
  });

  it("줄바꿈 안내가 Enter 한 번 기준으로 적혀 있다", () => {
    render(<MarkdownHelpPanel />);
    expect(screen.getByText(/Enter 한 번/)).toBeTruthy();
  });

  it("좁은 화면용 접기 버튼은 처음에 접힘이고 눌러서 펼친다", () => {
    render(<MarkdownHelpPanel />);
    const toggle = screen.getByRole("button", { name: "작성 도움말" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const body = document.getElementById(
      toggle.getAttribute("aria-controls") ?? "",
    );
    expect(body?.className).toContain("hidden");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(body?.className).not.toMatch(/(^|\s)hidden(\s|$)/);

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("패널 안에는 본문에 삽입하는 동작이 없다(버튼은 접기 하나뿐)", () => {
    render(<MarkdownHelpPanel />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
