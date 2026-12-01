import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownContent } from "@/components/markdown-content";
import { MARKDOWN_HELP_GROUPS } from "./markdown-help";

/** 항목마다 예시를 렌더했을 때 반드시 나와야 하는 요소(도움말이 약속한 모양) */
const EXPECTED_SELECTOR: Record<string, string> = {
  h1: "h2.text-3xl",
  h2: "h2.text-2xl",
  h3: "h3",
  bold: "strong",
  italic: "em",
  strike: "del",
  "inline-code": "code",
  "line-break": "p br",
  paragraph: "p + p",
  divider: "hr",
  ul: "ul > li",
  ol: "ol > li",
  quote: "blockquote",
  "code-block": "pre > code",
  link: "a[href]",
  table: "table th",
};

const allItems = MARKDOWN_HELP_GROUPS.flatMap((group) => group.items);

describe("작성 도움말 데이터", () => {
  it("항목 id가 모두 다르고 비어 있는 설명·예시가 없다", () => {
    const ids = allItems.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of allItems) {
      expect(item.label.trim()).not.toBe("");
      expect(item.example.trim()).not.toBe("");
      expect(item.description.trim()).not.toBe("");
    }
  });

  it("모든 항목에 렌더 검증 기준이 있다(새 항목을 넣으면 기준도 함께 넣어야 한다)", () => {
    for (const item of allItems) {
      expect(EXPECTED_SELECTOR[item.id], item.id).toBeTruthy();
    }
  });

  it.each(allItems.map((item) => [item.id, item] as const))(
    "%s 예시는 실제 렌더러에서 약속한 모양으로 그려진다",
    (id, item) => {
      const { container } = render(<MarkdownContent content={item.example} />);
      expect(container.querySelector(EXPECTED_SELECTOR[id]), id).toBeTruthy();
    },
  );

  it("렌더되지 않는 문법(원시 HTML 태그)은 안내하지 않는다", () => {
    for (const item of allItems) {
      expect(item.example).not.toMatch(/<\/?[a-z][^>]*>/i);
    }
  });

  it("스타일이 없는 #### 이하 제목은 안내하지 않는다", () => {
    for (const item of allItems) {
      expect(item.example).not.toMatch(/^#{4,}\s/m);
    }
  });
});
