/** 본문 작성 도움말의 한 항목: 입력할 문법과 화면에서 어떻게 보이는지 */
export type MarkdownHelpItem = {
  /** 항목 식별자(테스트·key용) */
  id: string;
  /** 항목 이름 */
  label: string;
  /** 본문에 입력하는 예시. 여러 줄이면 \n으로 구분한다 */
  example: string;
  /** 화면에서 어떻게 보이는지 한 줄 설명 */
  description: string;
};

/** 도움말 묶음 */
export type MarkdownHelpGroup = {
  id: string;
  title: string;
  items: MarkdownHelpItem[];
};

/**
 * 본문 작성 도움말(1순위 커맨드). 여기에 적는 문법은 모두 MarkdownContent가 실제로 그리는 것만 넣는다
 * (원시 HTML·글자 크기·색·첨자·수식·이모지 코드는 렌더되지 않으므로 제외).
 * `####` 이하 제목은 스타일이 없어 일반 글자처럼 보이므로 `###`까지만 안내한다.
 */
export const MARKDOWN_HELP_GROUPS: MarkdownHelpGroup[] = [
  {
    id: "heading",
    title: "제목 (글자 크기)",
    items: [
      {
        id: "h1",
        label: "큰 제목",
        example: "# 큰 제목",
        description: "가장 크고 굵은 제목. # 뒤에 공백을 넣어요",
      },
      {
        id: "h2",
        label: "중간 제목",
        example: "## 중간 제목",
        description: "한 단계 작은 제목",
      },
      {
        id: "h3",
        label: "작은 제목",
        example: "### 작은 제목",
        description: "가장 작은 제목",
      },
    ],
  },
  {
    id: "inline",
    title: "글자 꾸미기",
    items: [
      {
        id: "bold",
        label: "굵게",
        example: "**굵게**",
        description: "양쪽에 별표 두 개",
      },
      {
        id: "italic",
        label: "기울임",
        example: "*기울임*",
        description: "양쪽에 별표 한 개",
      },
      {
        id: "strike",
        label: "취소선",
        example: "~~취소선~~",
        description: "양쪽에 물결 두 개",
      },
      {
        id: "inline-code",
        label: "코드",
        example: "`코드`",
        description: "양쪽에 백틱. 회색 배경으로 보여요",
      },
    ],
  },
  {
    id: "lines",
    title: "줄과 문단",
    items: [
      {
        id: "line-break",
        label: "줄바꿈",
        example: "첫 줄\n둘째 줄",
        description: "Enter 한 번이면 다음 줄로 넘어가요",
      },
      {
        id: "paragraph",
        label: "문단 나누기",
        example: "첫 문단\n\n둘째 문단",
        description: "Enter 두 번(빈 줄)이면 문단 사이가 벌어져요",
      },
      {
        id: "divider",
        label: "구분선",
        example: "내용\n\n---\n\n내용",
        description: "앞뒤에 빈 줄을 두고 하이픈 세 개",
      },
    ],
  },
  {
    id: "block",
    title: "목록과 인용",
    items: [
      {
        id: "ul",
        label: "글머리 목록",
        example: "- 항목\n- 항목",
        description: "하이픈 뒤에 공백",
      },
      {
        id: "ol",
        label: "번호 목록",
        example: "1. 항목\n2. 항목",
        description: "숫자와 점 뒤에 공백",
      },
      {
        id: "quote",
        label: "인용",
        example: "> 인용문",
        description: "왼쪽에 선이 생기고 글자가 연해져요",
      },
    ],
  },
  {
    id: "insert",
    title: "코드·링크·표",
    items: [
      {
        id: "code-block",
        label: "코드 블록",
        example: "```\n코드\n```",
        description: "백틱 세 개로 위아래를 감싸요",
      },
      {
        id: "link",
        label: "링크",
        example: "[글자](https://주소)",
        description: "바깥 주소는 새 탭에서 열려요",
      },
      {
        id: "table",
        label: "표",
        example: "| 이름 | 값 |\n| --- | --- |\n| a | 1 |",
        description: "둘째 줄의 --- 가 머리글을 나눠요",
      },
    ],
  },
];
