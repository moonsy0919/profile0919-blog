import { DevLogForm } from "@/components/dev-log-form";
import { getTagOptions } from "@/lib/data";
import { requireAdmin } from "@/lib/auth/require-admin";

/** 개발 일기 게시(/dev-logs/new). 프로덕션에도 열려 있고 관리자만 쓸 수 있다(비관리자는 로그인으로 보낸다). */
export default async function DevLogNewPage() {
  await requireAdmin("/dev-logs/new");
  const tags = await getTagOptions();
  return <DevLogForm tags={tags} />;
}
