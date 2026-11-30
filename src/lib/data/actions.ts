"use server";

import { revalidatePath } from "next/cache";
import { isBucketImageUrl } from "@/lib/storage/paths";
import { removeBucketImage } from "@/lib/storage/remove-server";
import { createClient } from "@/lib/supabase/server";
import { devLogFormSchema } from "@/lib/validation/dev-log";
import { zodErrorToFieldErrors } from "@/lib/validation/errors";
import { tagNameSchema } from "@/lib/validation/fields";
import { postFormSchema } from "@/lib/validation/post";
import { profileFormSchema } from "@/lib/validation/profile";
import { getViewer } from "./reads";
import type {
  ActionErrorCode,
  ActionResult,
  DevLogInput,
  DevLogRef,
  PostInput,
  PostRef,
  Profile,
  ProfileInput,
  Tag,
  UpdateDevLogInput,
  UpdatePostInput,
} from "./types";

/*
 * 쓰기 서버 액션. 모두 실구현이다(createTag·createPost·updatePost·deletePost·createDevLog·updateDevLog·deleteDevLog·updateProfile).
 * 각 액션은 관리자 재검증 → Zod 검증 → DB 호출 → revalidatePath 순서를 따르고, 예외 대신 결과 객체를 돌려준다.
 * 'use server' 파일은 async 함수만 export할 수 있으므로 헬퍼는 export하지 않는다.
 */

/** 성공 결과를 만든다 */
function succeed<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

/** 실패 결과를 만든다. 예외 대신 이 값을 돌려준다 */
function fail<T>(
  code: ActionErrorCode,
  message: string,
  fieldErrors?: Record<string, string>,
): ActionResult<T> {
  return { ok: false, error: { code, message, fieldErrors } };
}

/** 게시글 저장에 실패했을 때 보일 문구 */
const POST_SAVE_FAILED_MESSAGE = "저장하지 못했습니다. 다시 시도해 주세요";

/** slug 중복 문구 */
const SLUG_TAKEN_MESSAGE = "이미 사용 중인 slug입니다.";

/** 수정 대상 글이 없을 때 문구 */
const POST_NOT_FOUND_MESSAGE = "글을 찾을 수 없습니다.";

/** uuid 형식. 형식이 아닌 id는 DB를 부르지 않고 "없음"으로 본다(Postgres 22P02가 일반 오류가 되는 것 방지) */
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 게시글 입력을 검증한다. Zod 스키마(폼과 공용) 뒤에 썸네일을 확인한다.
 * 썸네일은 이 버킷의 `posts/` 경로이거나 수정 전 값과 같을 때만 허용한다(버킷 밖 기존 값을 그대로 두는 수정을 막지 않기 위해).
 * @param input 폼이 보낸 입력
 * @param currentThumbnail 수정 전 썸네일 주소 (작성이면 null)
 */
function parsePostInput(
  input: PostInput,
  currentThumbnail: string | null,
): ActionResult<PostInput> {
  const parsed = postFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorToFieldErrors(parsed.error);
    const message = Object.values(fieldErrors)[0] ?? "입력값을 확인해 주세요";
    return fail("validation", message, fieldErrors);
  }
  const { thumbnailUrl } = parsed.data;
  const allowed =
    !thumbnailUrl ||
    isBucketImageUrl(thumbnailUrl, ["posts"]) ||
    thumbnailUrl === currentThumbnail;
  if (!allowed) {
    const message = "허용되지 않는 이미지 주소입니다";
    return fail("validation", message, { thumbnailUrl: message });
  }
  return succeed(parsed.data);
}

/**
 * 사용자 세션의 서버 클라이언트로 `save_post`를 호출한다(security invoker라 RLS가 적용된다).
 * slug 중복(23505)은 slug 필드 오류(conflict), 수정 대상 없음(P0002)은 notFound, 그 외·빈 행·예외는 일반 오류(unknown)다.
 * @param id 수정할 글 id (작성이면 null)
 * @param input 검증을 통과한 입력
 */
async function callSavePost(
  id: string | null,
  input: PostInput,
): Promise<ActionResult<PostRef>> {
  try {
    const supabase = await createClient();
    // 생성 타입이 nullable 인자를 표현하지 못해 null(id 없음·썸네일 없음)은 단언으로 넘긴다
    const { data, error } = await supabase.rpc("save_post", {
      p_id: id as string,
      p_slug: input.slug,
      p_title: input.title,
      p_content: input.content,
      p_thumbnail_url: input.thumbnailUrl as string,
      p_tag_ids: input.tagIds,
    });
    if (error?.code === "23505") {
      return fail("conflict", SLUG_TAKEN_MESSAGE, { slug: SLUG_TAKEN_MESSAGE });
    }
    if (error?.code === "P0002")
      return fail("notFound", POST_NOT_FOUND_MESSAGE);
    if (error || !data?.id) {
      console.error("게시글 저장 실패", error);
      return fail("unknown", POST_SAVE_FAILED_MESSAGE);
    }
    return succeed({ id: data.id, slug: data.slug });
  } catch (error) {
    console.error("게시글 저장 중 예외", error);
    return fail("unknown", POST_SAVE_FAILED_MESSAGE);
  }
}

/** 저장 직전 글의 slug와 썸네일 주소 */
type PostBefore = { slug: string; thumbnailUrl: string | null };

/**
 * 수정 전 글의 slug·썸네일을 조회한다(이전 slug 경로 재검증과 썸네일 허용 판정에 쓴다).
 * 행이 없으면 notFound, 조회 실패·예외는 unknown이다.
 * @param id 글 id
 */
async function readPostBefore(id: string): Promise<ActionResult<PostBefore>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("posts")
      .select("slug, thumbnail_url")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      console.error("수정 전 글 조회 실패", error);
      return fail("unknown", POST_SAVE_FAILED_MESSAGE);
    }
    if (!data) return fail("notFound", POST_NOT_FOUND_MESSAGE);
    return succeed({ slug: data.slug, thumbnailUrl: data.thumbnail_url });
  } catch (error) {
    console.error("수정 전 글 조회 중 예외", error);
    return fail("unknown", POST_SAVE_FAILED_MESSAGE);
  }
}

/**
 * 목록(`/`)과 글 상세 경로를 재검증한다. slug가 바뀐 수정이면 이전 slug 경로도 함께 넘긴다.
 * @param slugs 재검증할 글 slug들
 */
function revalidatePostPaths(slugs: string[]): void {
  revalidatePath("/");
  for (const slug of new Set(slugs)) revalidatePath(`/posts/${slug}`);
}

/**
 * 게시글을 작성한다. 관리자 재검증 → 입력·이미지 URL 검증 → `save_post` → 캐시 재검증 순서다.
 * 권한 없음(forbidden)·검증 실패(validation)·slug 중복(conflict)·그 외(unknown)로 알리고 예외는 던지지 않는다.
 * @param input 제목·slug·본문·썸네일 URL·태그 id
 */
export async function createPost(
  input: PostInput,
): Promise<ActionResult<PostRef>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");

  const parsed = parsePostInput(input, null);
  if (!parsed.ok) return parsed;

  const result = await callSavePost(null, parsed.data);
  if (result.ok) revalidatePostPaths([result.data.slug]);
  return result;
}

/**
 * 게시글을 수정한다. 관리자 재검증 → id 형식 → 수정 전 글 조회 → 입력·이미지 URL 검증 → `save_post`(기존 id) → 캐시 재검증 순서다.
 * 대상이 없으면(이미 삭제됨 포함) notFound, slug 중복이면 slug 필드 conflict다. slug가 바뀌면 이전 slug 경로도 재검증한다.
 * @param input 글 id와 수정할 값
 */
export async function updatePost(
  input: UpdatePostInput,
): Promise<ActionResult<PostRef>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");
  if (!UUID_PATTERN.test(input.id)) {
    return fail("notFound", POST_NOT_FOUND_MESSAGE);
  }

  const before = await readPostBefore(input.id);
  if (!before.ok) return before;
  const parsed = parsePostInput(input, before.data.thumbnailUrl);
  if (!parsed.ok) return parsed;

  const result = await callSavePost(input.id, parsed.data);
  if (result.ok) revalidatePostPaths([before.data.slug, result.data.slug]);
  return result;
}

/** 글 삭제 결과 문구 */
const POST_ALREADY_DELETED_MESSAGE = "이미 삭제된 글입니다.";
const POST_DELETE_FAILED_MESSAGE = "삭제하지 못했습니다. 다시 시도해 주세요";

/**
 * `posts` 행을 지운다(`post_tags`는 on delete cascade). 사용자 세션이라 RLS가 적용된다.
 * 삭제된 행이 없으면(조회 뒤 동시 삭제·권한 없음) 오류 없이 0행이므로 notFound로 본다.
 * @param id 삭제할 글 id
 */
async function deletePostRecord(id: string): Promise<ActionResult<null>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("posts")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) {
      console.error("게시글 삭제 실패", error);
      return fail("unknown", POST_DELETE_FAILED_MESSAGE);
    }
    if (data.length === 0) {
      return fail("notFound", POST_ALREADY_DELETED_MESSAGE);
    }
    return succeed(null);
  } catch (error) {
    console.error("게시글 삭제 중 예외", error);
    return fail("unknown", POST_DELETE_FAILED_MESSAGE);
  }
}

/**
 * 게시글을 삭제한다. 관리자 재검증 → id 형식 → 삭제 전 글(slug·썸네일) 조회 → DB 삭제 → 캐시 재검증 → Storage 정리 순서다.
 * DB 삭제 성공이 기준이라 Storage 정리가 실패해도 로그만 남기고 성공으로 돌려준다(고아 파일 허용).
 * 이미 없으면(삭제됨 포함) notFound다.
 * @param id 삭제할 글 id
 */
export async function deletePost(id: string): Promise<ActionResult<null>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");
  if (!UUID_PATTERN.test(id)) {
    return fail("notFound", POST_ALREADY_DELETED_MESSAGE);
  }

  const before = await readPostBefore(id);
  if (!before.ok) {
    return before.error.code === "notFound"
      ? fail("notFound", POST_ALREADY_DELETED_MESSAGE)
      : fail("unknown", POST_DELETE_FAILED_MESSAGE);
  }
  const result = await deletePostRecord(id);
  if (!result.ok) return result;

  revalidatePostPaths([before.data.slug]);
  await removeBucketImage(before.data.thumbnailUrl, "posts");
  return result;
}

/** 개발 일기 저장에 실패했을 때 보일 문구 */
const DEV_LOG_SAVE_FAILED_MESSAGE = "저장하지 못했습니다. 다시 시도해 주세요";

/** GitHub URL check 위반 문구와 DB 제약 이름(Zod가 먼저 막지만 서버 직접 호출에 대비한다) */
const GITHUB_URL_MESSAGE =
  "https://github.com/ 로 시작하는 주소를 입력해 주세요";
const GITHUB_URL_CONSTRAINT = "dev_logs_github_url_check";

/** 수정 대상 개발 일기가 없을 때 문구 */
const DEV_LOG_NOT_FOUND_MESSAGE = "개발 일기를 찾을 수 없습니다.";

/**
 * 개발 일기 입력을 검증한다. Zod 스키마(폼과 공용) 뒤에 썸네일을 확인한다.
 * 썸네일은 이 버킷의 `dev-logs/` 경로이거나 수정 전 값과 같을 때만 허용한다(버킷 밖 기존 값을 그대로 두는 수정을 막지 않기 위해).
 * @param input 폼이 보낸 입력
 * @param currentThumbnail 수정 전 썸네일 주소 (게시면 null)
 */
function parseDevLogInput(
  input: DevLogInput,
  currentThumbnail: string | null,
): ActionResult<DevLogInput> {
  const parsed = devLogFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorToFieldErrors(parsed.error);
    const message = Object.values(fieldErrors)[0] ?? "입력값을 확인해 주세요";
    return fail("validation", message, fieldErrors);
  }
  const { thumbnailUrl } = parsed.data;
  const allowed =
    !thumbnailUrl ||
    isBucketImageUrl(thumbnailUrl, ["dev-logs"]) ||
    thumbnailUrl === currentThumbnail;
  if (!allowed) {
    const message = "허용되지 않는 이미지 주소입니다";
    return fail("validation", message, { thumbnailUrl: message });
  }
  return succeed(parsed.data);
}

/**
 * RPC 오류가 GitHub URL check 위반인지 판별한다(다른 check인 제목·본문 위반과 구분하려고 제약 이름을 본다).
 * @param error RPC 오류 (없으면 null)
 */
function isGithubUrlViolation(
  error: { code?: string; message?: string } | null,
): boolean {
  return (
    error?.code === "23514" &&
    Boolean(error.message?.includes(GITHUB_URL_CONSTRAINT))
  );
}

/**
 * `save_dev_log`의 RPC 오류를 결과로 분류한다. 오류가 없으면 null이다.
 * GitHub URL check 위반(23514)은 githubUrl 필드 오류, 수정 대상 없음(P0002)은 notFound, 그 외는 일반 오류(unknown)다.
 * @param error RPC 오류 (없으면 null)
 */
function classifySaveDevLogError(
  error: { code?: string; message?: string } | null,
): ActionResult<DevLogRef> | null {
  if (!error) return null;
  if (isGithubUrlViolation(error)) {
    return fail("validation", GITHUB_URL_MESSAGE, {
      githubUrl: GITHUB_URL_MESSAGE,
    });
  }
  if (error.code === "P0002") {
    return fail("notFound", DEV_LOG_NOT_FOUND_MESSAGE);
  }
  console.error("개발 일기 저장 실패", error);
  return fail("unknown", DEV_LOG_SAVE_FAILED_MESSAGE);
}

/**
 * 사용자 세션의 서버 클라이언트로 `save_dev_log`를 호출한다(security invoker라 RLS가 적용된다).
 * 오류는 `classifySaveDevLogError`로 분류하고, 빈 행·예외는 일반 오류(unknown)다.
 * @param id 수정할 개발 일기 id (게시면 null)
 * @param input 검증을 통과한 입력
 */
async function callSaveDevLog(
  id: string | null,
  input: DevLogInput,
): Promise<ActionResult<DevLogRef>> {
  try {
    const supabase = await createClient();
    // 생성 타입이 nullable 인자를 표현하지 못해 null(id 없음·썸네일 없음·GitHub URL 없음)은 단언으로 넘긴다
    const { data, error } = await supabase.rpc("save_dev_log", {
      p_id: id as string,
      p_title: input.title,
      p_content: input.content,
      p_thumbnail_url: input.thumbnailUrl as string,
      p_github_url: input.githubUrl as string,
      p_tag_ids: input.tagIds,
    });
    const failure = classifySaveDevLogError(error);
    if (failure) return failure;
    if (!data?.id) {
      console.error("개발 일기 저장 결과가 비어 있습니다");
      return fail("unknown", DEV_LOG_SAVE_FAILED_MESSAGE);
    }
    return succeed({ id: data.id });
  } catch (error) {
    console.error("개발 일기 저장 중 예외", error);
    return fail("unknown", DEV_LOG_SAVE_FAILED_MESSAGE);
  }
}

/**
 * 개발 일기를 게시한다. 관리자 재검증 → 입력·이미지 URL 검증 → `save_dev_log` → 캐시 재검증 순서다.
 * 권한 없음(forbidden)·검증 실패(validation)·그 외(unknown)로 알리고 예외는 던지지 않는다.
 * @param input 제목·본문·썸네일 URL·GitHub URL·태그 id
 */
export async function createDevLog(
  input: DevLogInput,
): Promise<ActionResult<DevLogRef>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");

  const parsed = parseDevLogInput(input, null);
  if (!parsed.ok) return parsed;

  const result = await callSaveDevLog(null, parsed.data);
  if (result.ok) revalidateDevLogLists();
  return result;
}

/** 메인(`/`)과 개발 일기 목록(`/dev-logs`)을 재검증한다. 새 일기는 상세 캐시가 아직 없어 게시는 이것만 부른다 */
function revalidateDevLogLists(): void {
  revalidatePath("/");
  revalidatePath("/dev-logs");
}

/**
 * 수정 전 개발 일기의 썸네일 주소를 조회한다(썸네일 허용 판정에 쓴다).
 * 행이 없으면 notFound, 조회 실패·예외는 unknown이다.
 * @param id 개발 일기 id
 */
async function readDevLogBefore(
  id: string,
): Promise<ActionResult<{ thumbnailUrl: string | null }>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("dev_logs")
      .select("thumbnail_url")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      console.error("수정 전 개발 일기 조회 실패", error);
      return fail("unknown", DEV_LOG_SAVE_FAILED_MESSAGE);
    }
    if (!data) return fail("notFound", DEV_LOG_NOT_FOUND_MESSAGE);
    return succeed({ thumbnailUrl: data.thumbnail_url });
  } catch (error) {
    console.error("수정 전 개발 일기 조회 중 예외", error);
    return fail("unknown", DEV_LOG_SAVE_FAILED_MESSAGE);
  }
}

/**
 * 개발 일기를 수정한다. 관리자 재검증 → id 형식 → 수정 전 일기 조회 → 입력·이미지 URL 검증 → `save_dev_log`(기존 id) → 캐시 재검증 순서다.
 * 대상이 없으면(이미 삭제됨 포함) notFound이고, 성공하면 메인·목록과 해당 상세 경로를 재검증한다.
 * @param input 일기 id와 수정할 값
 */
export async function updateDevLog(
  input: UpdateDevLogInput,
): Promise<ActionResult<DevLogRef>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");
  if (!UUID_PATTERN.test(input.id)) {
    return fail("notFound", DEV_LOG_NOT_FOUND_MESSAGE);
  }

  const before = await readDevLogBefore(input.id);
  if (!before.ok) return before;
  const parsed = parseDevLogInput(input, before.data.thumbnailUrl);
  if (!parsed.ok) return parsed;

  const result = await callSaveDevLog(input.id, parsed.data);
  if (result.ok) {
    revalidateDevLogLists();
    revalidatePath(`/dev-logs/${result.data.id}`);
  }
  return result;
}

/** 개발 일기 삭제 결과 문구 */
const DEV_LOG_ALREADY_DELETED_MESSAGE = "이미 삭제된 개발 일기입니다.";
const DEV_LOG_DELETE_FAILED_MESSAGE = "삭제하지 못했습니다. 다시 시도해 주세요";

/**
 * `dev_logs` 행을 지운다(`dev_log_tags`는 on delete cascade). 사용자 세션이라 RLS가 적용된다.
 * 삭제된 행이 없으면(조회 뒤 동시 삭제·권한 없음) 오류 없이 0행이므로 notFound로 본다.
 * @param id 삭제할 개발 일기 id
 */
async function deleteDevLogRecord(id: string): Promise<ActionResult<null>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("dev_logs")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) {
      console.error("개발 일기 삭제 실패", error);
      return fail("unknown", DEV_LOG_DELETE_FAILED_MESSAGE);
    }
    if (data.length === 0) {
      return fail("notFound", DEV_LOG_ALREADY_DELETED_MESSAGE);
    }
    return succeed(null);
  } catch (error) {
    console.error("개발 일기 삭제 중 예외", error);
    return fail("unknown", DEV_LOG_DELETE_FAILED_MESSAGE);
  }
}

/**
 * 개발 일기를 삭제한다. 관리자 재검증 → id 형식 → 삭제 전 썸네일 조회 → DB 삭제 → 캐시 재검증 → Storage 정리 순서다.
 * DB 삭제 성공이 기준이라 Storage 정리가 실패해도 로그만 남기고 성공으로 돌려준다(고아 파일 허용).
 * 이미 없으면(삭제됨 포함) notFound다.
 * @param id 삭제할 개발 일기 id
 */
export async function deleteDevLog(id: string): Promise<ActionResult<null>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");
  if (!UUID_PATTERN.test(id)) {
    return fail("notFound", DEV_LOG_ALREADY_DELETED_MESSAGE);
  }

  const before = await readDevLogBefore(id);
  if (!before.ok) {
    return before.error.code === "notFound"
      ? fail("notFound", DEV_LOG_ALREADY_DELETED_MESSAGE)
      : fail("unknown", DEV_LOG_DELETE_FAILED_MESSAGE);
  }
  const result = await deleteDevLogRecord(id);
  if (!result.ok) return result;

  revalidateDevLogLists();
  revalidatePath(`/dev-logs/${id}`);
  await removeBucketImage(before.data.thumbnailUrl, "dev-logs");
  return result;
}

/** 태그 등록에 실패했을 때 보일 문구 */
const TAG_FAILED_MESSAGE = "태그를 추가하지 못했습니다. 다시 시도해 주세요";

/**
 * 태그를 추가한다. 관리자 재검증 → 이름 검증 → `add_tag` DB 함수 순서로 처리한다.
 * 대소문자 무시로 이미 있으면 새로 만들지 않고 기존 태그(최초 등록 표기)를 돌려준다.
 * 예외를 던지지 않고 권한 없음(forbidden)·검증 실패(validation)·그 외(unknown)로 알린다.
 * @param name 새 태그 이름 (앞뒤 공백·`#`은 검증 단계에서 정리된다)
 */
export async function createTag(name: string): Promise<ActionResult<Tag>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");

  const parsed = tagNameSchema.safeParse(name);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "태그 이름을 확인해 주세요";
    return fail("validation", message, { name: message });
  }
  return addTagRecord(parsed.data);
}

/**
 * 사용자 세션의 서버 클라이언트로 `add_tag`를 호출한다(security invoker라 RLS가 적용된다).
 * 행이 돌아오지 않으면(권한·정책으로 등록이 막힌 경우 포함) 실패로 본다.
 */
async function addTagRecord(tagName: string): Promise<ActionResult<Tag>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("add_tag", {
      tag_name: tagName,
    });
    if (error || !data?.id) {
      console.error("태그 등록 실패", error);
      return fail("unknown", TAG_FAILED_MESSAGE);
    }
    return succeed({ id: data.id, name: data.name });
  } catch (error) {
    console.error("태그 등록 중 예외", error);
    return fail("unknown", TAG_FAILED_MESSAGE);
  }
}

/** 태그 삭제에 실패했을 때 보일 문구 */
const TAG_DELETE_FAILED_MESSAGE =
  "태그를 삭제하지 못했습니다. 다시 시도해 주세요";

/** 사용 중인 태그를 지우려 할 때 보일 문구 */
const TAG_IN_USE_MESSAGE = "사용 중인 태그는 삭제할 수 없습니다";

/**
 * 연결된 글·개발 일기가 없는 태그를 삭제한다. 관리자 재검증 → id 형식 → `delete_unused_tag` 순서다.
 * 연결 여부 확인과 삭제는 DB 함수가 한 번에 처리한다(연결이 있으면 지우지 않는다).
 * 지워지지 않았을 때 태그가 이미 없으면 성공, 남아 있으면 사용 중이라 conflict로 알린다.
 * @param id 삭제할 태그 id
 */
export async function deleteTag(
  id: string,
): Promise<ActionResult<{ id: string }>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");
  if (!UUID_PATTERN.test(id)) {
    return fail("validation", "올바르지 않은 태그입니다.");
  }

  const result = await removeUnusedTag(id);
  if (!result.ok) return result;
  if (result.data) {
    revalidatePath("/posts/new");
    revalidatePath("/dev-logs/new");
  }
  return succeed({ id });
}

/**
 * `delete_unused_tag`를 호출한다. 지워졌으면 true, 지우지 않았다면 태그가 이미 없을 때만 false(성공)다.
 * 태그가 남아 있는데 지워지지 않았다면 연결이 있는 것이라 conflict로 돌려준다.
 */
async function removeUnusedTag(id: string): Promise<ActionResult<boolean>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("delete_unused_tag", {
      p_tag_id: id,
    });
    if (error) {
      console.error("태그 삭제 실패", error);
      return fail("unknown", TAG_DELETE_FAILED_MESSAGE);
    }
    if (data) return succeed(true);

    const left = await supabase
      .from("tags")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (left.error) return fail("unknown", TAG_DELETE_FAILED_MESSAGE);
    return left.data ? fail("conflict", TAG_IN_USE_MESSAGE) : succeed(false);
  } catch (error) {
    console.error("태그 삭제 중 예외", error);
    return fail("unknown", TAG_DELETE_FAILED_MESSAGE);
  }
}

/** 프로필 저장 실패 문구 */
const PROFILE_SAVE_FAILED_MESSAGE = "저장하지 못했습니다. 다시 시도해 주세요";

/** 서버 액션이 쓰는 Supabase 클라이언트 타입 */
type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * 토큰에서 본인 id(sub)를 읽는다. `profiles` 행은 본인 id로만 쓸 수 있다(RLS).
 * @param supabase 사용자 세션 클라이언트
 * @returns 본인 id, 없으면 null
 */
async function readUserId(supabase: ServerClient): Promise<string | null> {
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

/**
 * 수정 전 프로필 이미지 주소를 조회한다(이미지 허용 판정에 쓴다). 행이 아직 없으면 null이다.
 * @param supabase 사용자 세션 클라이언트
 * @param userId 본인 id
 */
async function readAvatarBefore(
  supabase: ServerClient,
  userId: string,
): Promise<ActionResult<{ avatarUrl: string | null }>> {
  const { data, error } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("수정 전 프로필 조회 실패", error);
    return fail("unknown", PROFILE_SAVE_FAILED_MESSAGE);
  }
  return succeed({ avatarUrl: data?.avatar_url ?? null });
}

/**
 * 프로필 입력을 검증한다. 이미지는 비었거나 이 버킷의 `profile/` 경로이거나 수정 전 값과 같을 때만 허용한다.
 * @param input 폼이 보낸 입력
 * @param currentAvatar 수정 전 이미지 주소
 */
function parseProfileInput(
  input: ProfileInput,
  currentAvatar: string | null,
): ActionResult<ProfileInput> {
  const parsed = profileFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorToFieldErrors(parsed.error);
    const message = Object.values(fieldErrors)[0] ?? "입력값을 확인해 주세요";
    return fail("validation", message, fieldErrors);
  }
  const { avatarUrl } = parsed.data;
  const allowed =
    !avatarUrl ||
    isBucketImageUrl(avatarUrl, ["profile"]) ||
    avatarUrl === currentAvatar;
  if (!allowed) {
    const message = "허용되지 않는 이미지 주소입니다";
    return fail("validation", message, { avatarUrl: message });
  }
  return succeed(parsed.data);
}

/**
 * 프로필 저장 오류를 분류한다. 권한 거부(42501)는 forbidden, 이름 check 위반(23514)은 필드 오류, 그 외는 unknown이다.
 * @param error 저장 오류
 */
function classifyProfileError(error: { code?: string }): ActionResult<Profile> {
  if (error.code === "42501") return fail("forbidden", "권한이 없습니다.");
  if (error.code === "23514") {
    const message = "표시 이름을 확인해 주세요";
    return fail("validation", message, { displayName: message });
  }
  console.error("프로필 저장 실패", error);
  return fail("unknown", PROFILE_SAVE_FAILED_MESSAGE);
}

/**
 * `profiles` 본인 행을 upsert한다(행이 없어도 만든다). RLS가 본인·관리자 한정을 강제한다.
 * @param supabase 사용자 세션 클라이언트
 * @param userId 본인 id
 * @param input 검증을 통과한 입력
 */
async function upsertProfile(
  supabase: ServerClient,
  userId: string,
  input: ProfileInput,
): Promise<ActionResult<Profile>> {
  const row = {
    id: userId,
    display_name: input.displayName,
    avatar_url: input.avatarUrl,
  };
  const { data, error } = await supabase
    .from("profiles")
    .upsert(row, { onConflict: "id" })
    .select("id, display_name, avatar_url")
    .single();
  if (error) return classifyProfileError(error);
  return succeed({
    id: data.id,
    displayName: data.display_name,
    avatarUrl: data.avatar_url,
  });
}

/**
 * 프로필(표시 이름·이미지)을 수정한다. 관리자 재검증 → 본인 id → 수정 전 이미지 조회 → 입력·이미지 URL 검증 → `profiles` upsert → 캐시 재검증 순서다.
 * 헤더 중앙 프로필은 메인(`/`)에만 있어 성공하면 `/`를 재검증한다. 예외는 던지지 않고 unknown으로 알린다.
 * @param input 표시 이름과 이미지 URL
 */
export async function updateProfile(
  input: ProfileInput,
): Promise<ActionResult<Profile>> {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return fail("forbidden", "권한이 없습니다.");
  try {
    const supabase = await createClient();
    const userId = await readUserId(supabase);
    if (!userId) return fail("forbidden", "권한이 없습니다.");
    const before = await readAvatarBefore(supabase, userId);
    if (!before.ok) return before;
    const parsed = parseProfileInput(input, before.data.avatarUrl);
    if (!parsed.ok) return parsed;
    const result = await upsertProfile(supabase, userId, parsed.data);
    if (result.ok) revalidatePath("/");
    return result;
  } catch (error) {
    console.error("프로필 저장 중 예외", error);
    return fail("unknown", PROFILE_SAVE_FAILED_MESSAGE);
  }
}
