import { expect } from "@playwright/test";
import { createServiceClient } from "./admin-session";
import { E2E_PREFIX } from "./post-seed";

// 개발 일기 쓰기 E2E가 공유하는 시드 보호·정리 도구. 운영 Supabase를 함께 쓰므로
// 테스트가 만든 `[e2e]` 일기·태그만 지우고, 원래 있던 시드 일기는 시작 시점에 기록해 두었다가 끝에서 같은지 확인한다.

/** 테스트가 만든 개발 일기·태그 접두어 (게시글 E2E와 같은 값) */
export { E2E_PREFIX };

/**
 * `[e2e]`가 아닌 개발 일기(시드)의 지문(`id|updated_at|title`)을 정렬해 돌려준다. 테스트 시작 시점의 기준값으로 쓴다.
 * updated_at은 수정될 때마다 트리거가 갱신하므로, 시드 일기의 id뿐 아니라 내용이 바뀌었는지도 잡아낸다.
 */
export async function snapshotSeedDevLogs(): Promise<string[]> {
  const { data, error } = await createServiceClient()
    .from("dev_logs")
    .select("id, title, updated_at")
    .not("title", "like", `${E2E_PREFIX}%`);
  if (error) throw new Error(`시드 개발 일기 조회 실패: ${error.message}`);
  return data.map((r) => `${r.id}|${r.updated_at}|${r.title}`).sort();
}

/**
 * 시드 개발 일기가 기록해 둔 그대로인지 확인한다. 사라지거나 늘거나 수정되면 실패한다.
 * @param expected snapshotSeedDevLogs가 돌려준 기준값
 */
export async function assertSeedDevLogsIntact(
  expected: string[],
): Promise<void> {
  expect(await snapshotSeedDevLogs(), "시드 개발 일기가 바뀌었습니다").toEqual(
    expected,
  );
}

/** 남은 `[e2e]` 개발 일기·태그를 서비스 키로 지운다(dev_log_tags는 cascade) */
export async function cleanupDevLogs(): Promise<void> {
  const service = createServiceClient();
  await service.from("dev_logs").delete().like("title", `${E2E_PREFIX}%`);
  await service.from("tags").delete().like("name", `${E2E_PREFIX}%`);
}

/** 제목으로 개발 일기와 연결된 태그 이름을 조회한다 */
export async function readDevLogByTitle(title: string) {
  const { data, error } = await createServiceClient()
    .from("dev_logs")
    .select("id, github_url, thumbnail_url, dev_log_tags(tags(name))")
    .eq("title", title)
    .maybeSingle();
  if (error) throw new Error(`개발 일기 조회 실패: ${error.message}`);
  if (!data) return null;
  // 생성 타입은 조인 결과를 배열로 추론하지만 런타임에는 단일 객체라 둘 다 받는다
  const tagNames = data.dev_log_tags.flatMap((link) =>
    [link.tags].flat().map((tag) => tag.name),
  );
  return { id: data.id, githubUrl: data.github_url, tagNames };
}

/** 서비스 키로 만들 개발 일기 입력 */
export type SeedDevLog = {
  /** `[e2e]`로 시작해야 한다(정리 대상 표시) */
  title: string;
  /** 지정하지 않으면 시드 본문 */
  content?: string;
  githubUrl?: string | null;
  /** 지정하지 않으면 썸네일 없음 */
  thumbnailUrl?: string | null;
  /** 연결할 태그 이름. 각각 `[e2e]`로 시작해야 한다 */
  tagNames?: string[];
  /** 지정하지 않으면 지금 시각. 페이지 경계 시나리오에서 가장 오래된 일기를 만들 때 쓴다 */
  createdAt?: string;
};

/**
 * 서비스 키로 개발 일기(와 태그 연결)를 직접 만들고 id를 돌려준다.
 * 폼은 created_at을 정할 수 없어 페이지 경계 시나리오용으로 쓴다. 정리는 `cleanupDevLogs`가 맡는다.
 * @param input 제목·GitHub URL·태그 이름·생성 시각
 */
export async function seedDevLog(input: SeedDevLog): Promise<string> {
  const {
    title,
    content = "## 시드 본문\n\n읽기 검증용으로 만든 개발 일기입니다.",
    githubUrl = null,
    thumbnailUrl = null,
    tagNames = [],
    createdAt,
  } = input;
  for (const name of [title, ...tagNames]) {
    if (!name.startsWith(E2E_PREFIX)) {
      throw new Error(`시드 이름은 ${E2E_PREFIX}로 시작해야 합니다: ${name}`);
    }
  }
  const service = createServiceClient();
  const { data, error } = await service
    .from("dev_logs")
    .insert({
      title,
      content,
      github_url: githubUrl,
      thumbnail_url: thumbnailUrl,
      ...(createdAt ? { created_at: createdAt } : {}),
    })
    .select("id")
    .single();
  if (error) throw new Error(`개발 일기 시드 실패: ${error.message}`);
  for (const name of tagNames) {
    const tag = await service
      .from("tags")
      .insert({ name })
      .select("id")
      .single();
    if (tag.error) throw new Error(`태그 시드 실패: ${tag.error.message}`);
    const link = await service
      .from("dev_log_tags")
      .insert({ dev_log_id: data.id, tag_id: tag.data.id });
    if (link.error) throw new Error(`태그 연결 실패: ${link.error.message}`);
  }
  return data.id;
}

/** id로 읽은 개발 일기의 저장된 값 */
export type StoredDevLog = {
  title: string;
  content: string;
  githubUrl: string | null;
  thumbnailUrl: string | null;
  tagNames: string[];
  createdAt: string;
  updatedAt: string;
};

/**
 * id로 개발 일기의 저장된 값(태그 이름 포함)을 서비스 키로 읽는다. 없으면 null이다.
 * @param id 개발 일기 id
 */
export async function readDevLogById(id: string): Promise<StoredDevLog | null> {
  const { data, error } = await createServiceClient()
    .from("dev_logs")
    .select(
      "title, content, github_url, thumbnail_url, created_at, updated_at, dev_log_tags(tags(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`개발 일기 조회 실패: ${error.message}`);
  if (!data) return null;
  // 생성 타입은 조인 결과를 배열로 추론하지만 런타임에는 단일 객체라 둘 다 받는다
  const tagNames = data.dev_log_tags.flatMap((link) =>
    [link.tags].flat().map((tag) => tag.name),
  );
  return {
    title: data.title,
    content: data.content,
    githubUrl: data.github_url,
    thumbnailUrl: data.thumbnail_url,
    tagNames,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

/**
 * 서비스 키로 개발 일기를 지운다(폼을 연 사이에 다른 곳에서 삭제된 상황을 만든다).
 * @param id 개발 일기 id
 */
export async function deleteDevLogById(id: string): Promise<void> {
  const { error } = await createServiceClient()
    .from("dev_logs")
    .delete()
    .eq("id", id);
  if (error) throw new Error(`개발 일기 삭제 실패: ${error.message}`);
}

/** 전체 개발 일기 수를 센다(시드 + `[e2e]`). 페이지 수·마지막 페이지 카드 수의 기대값 계산에 쓴다 */
export async function countDevLogs(): Promise<number> {
  const { count, error } = await createServiceClient()
    .from("dev_logs")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(`개발 일기 수 조회 실패: ${error.message}`);
  return count ?? 0;
}

/** 제목이 `[e2e]`로 시작하는 개발 일기 수를 센다 */
export async function countE2eDevLogs(): Promise<number> {
  const { count, error } = await createServiceClient()
    .from("dev_logs")
    .select("id", { count: "exact", head: true })
    .like("title", `${E2E_PREFIX}%`);
  if (error) throw new Error(`개발 일기 개수 조회 실패: ${error.message}`);
  return count ?? 0;
}
