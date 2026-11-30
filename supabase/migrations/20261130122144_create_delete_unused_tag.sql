-- Task 025: 사용하지 않는 태그 삭제 함수 (연결된 글·개발 일기가 0개인 태그만)
-- post_tags·dev_log_tags의 tag_id FK가 on delete cascade라 정책만으로 delete를 열면
-- 사용 중인 태그를 지울 때 연결이 조용히 끊긴다. 그래서 연결이 없을 때만 지우는 함수로 한정한다.
-- 태그 행을 잠가(for update) 확인과 삭제 사이에 save_post·save_dev_log가 연결을 추가하는 경쟁을 막는다.
--
-- 되돌림 SQL (적용 전 기록, 필요 시 실행):
--   drop function if exists public.delete_unused_tag(uuid);

create function public.delete_unused_tag(p_tag_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  deleted_id uuid;
begin
  -- 연결을 추가하는 쪽(FK 검사의 KEY SHARE 잠금)과 충돌하도록 태그 행을 먼저 잠근다
  perform 1 from public.tags where id = p_tag_id for update;

  delete from public.tags t
  where t.id = p_tag_id
    and not exists (select 1 from public.post_tags pt where pt.tag_id = t.id)
    and not exists (select 1 from public.dev_log_tags dt where dt.tag_id = t.id)
  returning t.id into deleted_id;

  return deleted_id is not null;
end;
$$;
revoke execute on function public.delete_unused_tag(uuid) from public, anon;
grant execute on function public.delete_unused_tag(uuid) to authenticated;
