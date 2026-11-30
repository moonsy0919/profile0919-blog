"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { LeaveDialog } from "@/components/leave-dialog";
import { ProfileAvatarField } from "@/components/profile-avatar-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { profileConfig } from "@/config/profile";
import type { Profile } from "@/lib/data";
import { updateProfile } from "@/lib/data/actions";
import { isUploadFailure, saveWithImage } from "@/lib/storage/save-with-image";
import { useImagePicker } from "@/lib/use-image-picker";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { DISPLAY_NAME_MAX } from "@/lib/validation/constants";
import { zodErrorToFieldErrors } from "@/lib/validation/errors";
import {
  type ProfileFormValues,
  profileFormSchema,
} from "@/lib/validation/profile";

const SAVE_FAILED_MESSAGE = "저장하지 못했습니다. 다시 시도해 주세요";

/**
 * 프로필 폼의 상태와 동작을 관리한다.
 * 변경 여부(dirty)·이미지 선택·검증·저장·취소 이동을 한곳에서 다룬다.
 * @param initialProfile 서버가 조회한 현재 프로필
 */
function useProfileForm(initialProfile: Profile) {
  const router = useRouter();
  const avatar = useImagePicker();
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const dirty = displayName !== initialProfile.displayName || avatar.changed;
  useUnsavedChanges(dirty);

  const savedAvatarUrl = avatar.removed ? null : initialProfile.avatarUrl;
  const shownAvatar =
    avatar.previewUrl ?? savedAvatarUrl ?? profileConfig.avatarUrl;

  /**
   * 이미지 업로드 → 저장 → 이전 이미지 정리를 정해진 순서로 처리한다(saveWithImage).
   * 업로드가 실패하면 저장하지 않고 입력값을 유지한 채 안내만 보인다.
   * @param values 검증을 통과한 입력
   */
  async function save(values: ProfileFormValues) {
    const result = await saveWithImage({
      folder: "profile",
      file: avatar.file,
      removed: avatar.removed,
      previousUrl: initialProfile.avatarUrl,
      mode: "update",
      save: (avatarUrl) =>
        updateProfile({ displayName: values.displayName, avatarUrl }),
    });
    if (isUploadFailure(result)) {
      setUploadError(result.message);
      toast.error(result.message);
    } else if (result.ok) {
      toast.success("프로필이 저장되었습니다");
      router.push("/");
    } else {
      setFieldErrors(result.error.fieldErrors ?? {});
      if (!result.error.fieldErrors) toast.error(SAVE_FAILED_MESSAGE);
    }
  }

  /** 검증 → 업로드·저장 → 결과 분기 */
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = profileFormSchema.safeParse({
      displayName,
      avatarUrl: savedAvatarUrl,
    });
    if (!parsed.success) {
      setFieldErrors(zodErrorToFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setUploadError(null);
    setSubmitting(true);
    await save(parsed.data);
    setSubmitting(false);
  }

  /** 변경이 없으면 바로, 있으면 확인 후 메인으로 돌아간다 */
  function handleCancel() {
    if (dirty) setLeaveOpen(true);
    else router.push("/");
  }

  return {
    avatar,
    displayName,
    setDisplayName,
    fieldErrors,
    uploadError,
    submitting,
    leaveOpen,
    setLeaveOpen,
    shownAvatar,
    removable: avatar.previewUrl !== null || savedAvatarUrl !== null,
    handleSubmit,
    handleCancel,
    leave: () => router.push("/"),
  };
}

/**
 * 프로필 수정 폼. 현재 프로필 값으로 시작하고, 변경이 있을 때만 [취소]·새로고침에서 이탈을 확인한다.
 * 이미지는 [저장] 시점에 Storage `profile/` 폴더로 올리고, 저장 성공 뒤 이전 이미지를 지운다(Task 023).
 * @param initialProfile 서버가 조회한 현재 프로필
 */
export function ProfileForm({ initialProfile }: { initialProfile: Profile }) {
  const form = useProfileForm(initialProfile);
  const { avatar, fieldErrors, submitting } = form;

  return (
    <>
      <form
        onSubmit={form.handleSubmit}
        noValidate
        className="flex flex-col gap-8"
      >
        <FormField
          id="profile-display-name"
          label="표시 이름"
          hint={`헤더 중앙에 표시됩니다 (1~${DISPLAY_NAME_MAX}자)`}
          value={form.displayName}
          disabled={submitting}
          error={fieldErrors.displayName}
          onChange={(event) => form.setDisplayName(event.target.value)}
        />
        <ProfileAvatarField
          src={form.shownAvatar}
          error={
            avatar.error ?? form.uploadError ?? fieldErrors.avatarUrl ?? null
          }
          removable={form.removable}
          disabled={submitting}
          onSelect={avatar.select}
          onRemove={avatar.remove}
        />
        <ProfileFormActions
          submitting={submitting}
          onCancel={form.handleCancel}
        />
      </form>
      <LeaveDialog
        open={form.leaveOpen}
        onOpenChange={form.setLeaveOpen}
        onLeave={form.leave}
      />
    </>
  );
}

/** [취소]·[저장] 버튼 줄 */
function ProfileFormActions({
  submitting,
  onCancel,
}: {
  submitting: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-6">
      <Button
        type="button"
        variant="outline"
        disabled={submitting}
        onClick={onCancel}
      >
        취소
      </Button>
      <SubmitButton submitting={submitting} pendingLabel="저장 중…">
        저장
      </SubmitButton>
    </div>
  );
}
