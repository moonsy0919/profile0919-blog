import { createServiceClient } from "./admin-session";

// 프로필 수정 E2E가 공유하는 스냅샷·복원 도구. `profiles`는 운영 실데이터(관리자 1행)이므로
// 테스트가 바꾼 값은 반드시 시작 시점의 값으로 되돌리고, 테스트가 올린 `profile/` 객체는 지운다.

/** 프로필 행의 값 */
export type StoredProfile = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
};

/** 프로필 행을 서비스 키로 읽는다. 행이 없으면 null이다 */
export async function readProfileRow(): Promise<StoredProfile | null> {
  const { data, error } = await createServiceClient()
    .from("profiles")
    .select("id, display_name, avatar_url")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`프로필 조회 실패: ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    displayName: data.display_name,
    avatarUrl: data.avatar_url,
  };
}

/** Storage `profile/` 폴더의 객체 경로 목록을 돌려준다 */
export async function listProfileObjects(): Promise<string[]> {
  const { data, error } = await createServiceClient()
    .storage.from("thumbnails")
    .list("profile");
  if (error) throw new Error(`프로필 객체 조회 실패: ${error.message}`);
  return data
    .filter((item) => item.name !== ".emptyFolderPlaceholder")
    .map((item) => `profile/${item.name}`)
    .sort();
}

/** 시작 시점의 프로필 행과 `profile/` 객체 목록 */
export type ProfileSnapshot = {
  row: StoredProfile;
  objects: string[];
};

/** 시작 시점의 프로필 행(없으면 오류)과 객체 목록을 기록한다 */
export async function snapshotProfile(): Promise<ProfileSnapshot> {
  const row = await readProfileRow();
  if (!row) throw new Error("프로필 행이 없어 E2E를 실행할 수 없습니다");
  return { row, objects: await listProfileObjects() };
}

/**
 * 프로필 행을 기록해 둔 값으로 되돌리고, 기록 이후 생긴 `profile/` 객체를 지운다.
 * @param snapshot snapshotProfile이 돌려준 기준값
 */
export async function restoreProfile(snapshot: ProfileSnapshot): Promise<void> {
  const service = createServiceClient();
  const { error } = await service
    .from("profiles")
    .update({
      display_name: snapshot.row.displayName,
      avatar_url: snapshot.row.avatarUrl,
    })
    .eq("id", snapshot.row.id);
  if (error) throw new Error(`프로필 복원 실패: ${error.message}`);
  const extra = (await listProfileObjects()).filter(
    (path) => !snapshot.objects.includes(path),
  );
  if (extra.length > 0) await service.storage.from("thumbnails").remove(extra);
}

/** 프로필이 기록해 둔 값 그대로인지 확인할 때 쓰는 비교용 문자열 */
export function describeProfile(snapshot: ProfileSnapshot): string {
  const { row, objects } = snapshot;
  return `${row.id}|${row.displayName}|${row.avatarUrl ?? "null"}|${objects.join(",")}`;
}
