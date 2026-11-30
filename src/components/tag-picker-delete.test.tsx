import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TagPicker, type TagPickerTag } from "./tag-picker";

const { toast, createTag, deleteTag } = vi.hoisted(() => ({
  toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() },
  createTag: vi.fn(),
  deleteTag: vi.fn(),
}));

vi.mock("sonner", () => ({ toast }));
vi.mock("@/lib/data/actions", () => ({ createTag, deleteTag }));

const tags: TagPickerTag[] = [
  { id: "t1", name: "React", usageCount: 2 },
  { id: "t2", name: "미사용", usageCount: 0 },
  { id: "t3", name: "정보없음" },
];

/** 선택 상태를 품고 TagPicker를 렌더하는 테스트용 래퍼 */
function Harness({ initial = [] as string[] }) {
  const [ids, setIds] = useState(initial);
  return <TagPicker tags={tags} selectedIds={ids} onChange={setIds} />;
}

beforeEach(() => {
  vi.clearAllMocks();
  deleteTag.mockResolvedValue({ ok: true, data: { id: "t2" } });
});

describe("TagPicker 태그 삭제", () => {
  it("연결이 0개인 태그에만 [삭제]를 보인다", () => {
    render(<Harness />);
    expect(
      screen.getByRole("button", { name: "미사용 태그 삭제" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "React 태그 삭제" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "정보없음 태그 삭제" }),
    ).toBeNull();
  });

  it("선택 중인 태그는 삭제 후보에서 빠진다", () => {
    render(<Harness initial={["t2"]} />);
    expect(
      screen.queryByRole("button", { name: "미사용 태그 삭제" }),
    ).toBeNull();
  });

  it("취소하면 deleteTag를 부르지 않는다", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "미사용 태그 삭제" }));
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(deleteTag).not.toHaveBeenCalled();
  });

  it("확인하면 deleteTag를 부르고 후보에서 사라지며 토스트로 알린다", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "미사용 태그 삭제" }));
    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(deleteTag).toHaveBeenCalledWith("t2"));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "미사용 태그 삭제" }),
      ).toBeNull(),
    );
    expect(toast.success).toHaveBeenCalled();
  });

  it("사용 중이라 거부되면 서버 문구를 토스트로 보이고 태그를 남긴다", async () => {
    deleteTag.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "사용 중인 태그는 삭제할 수 없습니다",
      },
    });
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "미사용 태그 삭제" }));
    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "사용 중인 태그는 삭제할 수 없습니다",
      ),
    );
    expect(
      screen.getByRole("button", { name: "미사용 태그 삭제" }),
    ).toBeTruthy();
  });
});
