"use client";

import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Tag } from "@/lib/data";
import { deleteTag } from "@/lib/data/actions";

type UnusedTagListProps = {
  /** 연결된 글·개발 일기가 0개이고 선택되지 않은 태그 */
  tags: Tag[];
  /** 삭제에 성공했거나 이미 없는 태그를 목록에서 치우도록 알린다 */
  onDeleted: (id: string) => void;
  disabled?: boolean;
};

const FAILURE_MESSAGE = "태그를 삭제하지 못했습니다. 다시 시도해 주세요";

/** 삭제 확인 상태와 실행 핸들러를 관리한다 */
function useTagDelete(onDeleted: (id: string) => void) {
  const [target, setTarget] = useState<Tag | null>(null);
  const [pending, setPending] = useState(false);

  /** 진행 중에는 다이얼로그를 닫지 못하게 막는다 */
  function close() {
    if (!pending) setTarget(null);
  }

  /** deleteTag를 호출하고 결과를 토스트로 알린다. 사용 중이면 서버 문구를 그대로 보인다 */
  async function confirm() {
    if (!target || pending) return;
    setPending(true);
    const result = await deleteTag(target.id);
    setPending(false);
    if (result.ok) {
      toast.success(`'${target.name}' 태그를 삭제했습니다`);
      onDeleted(target.id);
    } else {
      toast.error(
        result.error.code === "conflict"
          ? result.error.message
          : FAILURE_MESSAGE,
      );
    }
    setTarget(null);
  }

  return { target, pending, setTarget, close, confirm };
}

/**
 * 사용하지 않는 태그 목록과 [삭제] 확인 다이얼로그.
 * 연결이 0개로 보이는 태그에만 삭제 버튼을 그리며, 최종 판단은 서버(DB 함수)가 한다.
 */
export function UnusedTagList({
  tags,
  onDeleted,
  disabled,
}: UnusedTagListProps) {
  const { target, pending, setTarget, close, confirm } =
    useTagDelete(onDeleted);
  if (tags.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs text-muted-foreground">
        사용하지 않는 태그 (글·개발 일기에 연결되지 않은 태그만 삭제할 수
        있습니다)
      </p>
      <ul className="flex flex-wrap gap-1.5" aria-label="사용하지 않는 태그">
        {tags.map((tag) => (
          <li key={tag.id}>
            <Badge variant="outline" className="gap-1">
              {tag.name}
              <button
                type="button"
                disabled={disabled || pending}
                aria-label={`${tag.name} 태그 삭제`}
                className="rounded-full hover:text-destructive"
                onClick={() => setTarget(tag)}
              >
                <Trash2Icon className="size-3" aria-hidden="true" />
              </button>
            </Badge>
          </li>
        ))}
      </ul>
      <Dialog open={target !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>태그를 삭제할까요?</DialogTitle>
            <DialogDescription>
              {`'${target?.name ?? ""}' 태그를 삭제합니다. 삭제한 태그는 되돌릴 수 없습니다.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={close}
            >
              취소
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={confirm}
            >
              {pending ? "삭제 중…" : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
