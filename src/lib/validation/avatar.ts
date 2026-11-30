import {
  AVATAR_ACCEPT_TYPES,
  AVATAR_MAX_BYTES,
} from "@/lib/validation/constants";

/**
 * 프로필 이미지 파일을 선택 직후 클라이언트에서 선검증한다.
 * 서버는 파일 본문을 받지 않고 이미지 주소만 검증하며, 형식·용량의 실제 강제는 Storage 버킷 제한(5MB·이미지 4종)이 맡는다(Task 023).
 * @param file 사용자가 고른 파일
 * @returns 통과하면 null, 아니면 화면에 보일 오류 문구
 */
export function validateAvatarFile(file: Pick<File, "type" | "size">) {
  if (!AVATAR_ACCEPT_TYPES.includes(file.type)) {
    return "PNG, JPG, GIF, WEBP 형식의 이미지만 올릴 수 있습니다";
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return "이미지는 5MB 이하로 올려 주세요";
  }
  return null;
}
