"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { MARKDOWN_HELP_GROUPS } from "@/lib/markdown-help";
import { cn } from "@/lib/utils";

/**
 * 본문 작성 도움말을 포스트잇 모양으로 보여 주는 패널.
 * 넓은 화면(lg 이상)에서는 항상 펼쳐 본문 입력 오른쪽에 두고, 좁은 화면에서는 제목 버튼으로 접고 편다.
 * 입력에는 영향을 주지 않는 설명 전용이다(클릭해도 본문에 삽입되지 않는다).
 * 노란 종이 위에 어두운 글자를 쓰므로 라이트·다크 테마 모두에서 같은 색을 쓴다.
 */
export function MarkdownHelpPanel({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  return (
    <aside
      aria-label="마크다운 작성 도움말"
      className={cn(
        // 윗부분의 접착 테이프 느낌의 띠(장식)
        "relative rounded-sm bg-yellow-100 text-yellow-950 shadow-md ring-1 ring-yellow-300/60 before:pointer-events-none before:absolute before:-top-2 before:left-1/2 before:h-4 before:w-16 before:-translate-x-1/2 before:rounded-sm before:bg-yellow-300/70 before:content-['']",
        // 살짝 기울어진 포스트잇(움직임 줄이기 설정이면 똑바로)
        "lg:rotate-1 motion-reduce:lg:rotate-0",
        className,
      )}
    >
      <h3 className="hidden px-4 pt-5 pb-2 text-sm font-bold lg:block">
        작성 도움말
      </h3>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-sm px-4 pt-3 text-left text-sm font-bold focus-visible:ring-2 focus-visible:ring-yellow-700 focus-visible:outline-none lg:hidden"
      >
        작성 도움말
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </button>
      <div
        id={bodyId}
        className={cn(
          "flex-col gap-4 px-4 pt-2 pb-4 text-xs",
          open ? "flex" : "hidden",
          // 도움말이 길어도 화면 높이의 절반 안으로 제한하고 안에서 스크롤한다
          "lg:flex lg:max-h-[max(14rem,calc(50vh-4.5rem))] lg:overflow-y-auto",
        )}
      >
        {MARKDOWN_HELP_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`${bodyId}-${group.id}`}>
            <h4 id={`${bodyId}-${group.id}`} className="mb-1.5 font-bold">
              {group.title}
            </h4>
            <ul className="flex flex-col gap-2">
              {group.items.map((item) => (
                <li key={item.id}>
                  <span className="font-medium">{item.label}</span>
                  <code className="mt-0.5 block rounded bg-yellow-200/80 px-1.5 py-1 font-mono break-all whitespace-pre-wrap">
                    {item.example}
                  </code>
                  <span className="text-yellow-900">{item.description}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
