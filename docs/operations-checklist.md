# 운영 점검 체크리스트

배포 후, 또는 정기적으로 운영 상태를 확인하는 절차입니다. 2026-12-01(Task 026)에 처음 수행했고 결과는 아래 "수행 기록"에 남깁니다. 로그인 차단 해제·신뢰 IP·키 유출 대응은 [admin-auth-operations.md](admin-auth-operations.md)를 따릅니다.

## 1. 설정 확인

Supabase 대시보드 → Authentication:

- [ ] 신규 가입 허용이 꺼져 있다
- [ ] 익명 로그인이 꺼져 있다
- [ ] Email 외 다른 provider가 모두 Disabled다
- [ ] (Pro 플랜 이상일 때) 누출된 비밀번호 보호가 켜져 있다

Vercel → Settings → Environment Variables (Production):

- [ ] `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`가 있다
- [ ] `E2E_*`가 없다

SQL·어드바이저로 교차 확인:

```sql
select count(*) as total_users,
       count(*) filter (where is_anonymous) as anon_users,
       count(*) filter (where email_confirmed_at is null) as unconfirmed
from auth.users;
```

- [ ] 사용자 수가 관리자 수와 같고 익명·미확인이 0이다
- [ ] 보안·성능 어드바이저에 새 경고가 없다 (의도된 경고 목록은 아래 "알려진 어드바이저 경고")

## 2. Open-Meteo 출처·약관

- [ ] 메인에 "Weather data by Open-Meteo.com" 링크가 보인다 (`href=https://open-meteo.com/`, 새 탭, `rel="noopener noreferrer"`)
- [ ] 다른 경로(`/dev-logs`, 글 상세, `/login`)에는 링크가 없고 `/api/weather`를 호출하지 않는다
- [ ] [이용 약관](https://open-meteo.com/en/terms)과 [라이선스](https://open-meteo.com/en/license)가 그대로다: 일 10,000·시간 5,000·분 600회, 광고·구독 없는 개인·비영리 사이트는 비상업 무료, CC BY 4.0 출처 표기
- [ ] 광고·구독을 붙이지 않았다 (붙이면 유료 플랜 필요)

## 3. 방문자 스모크 (로그인 없이)

| 경로                                           | 기대                          |
| ---------------------------------------------- | ----------------------------- |
| `/`, `/dev-logs`, `/login`                     | 200                           |
| 없는 경로, `/weather-header`                   | 404                           |
| `/posts/new`, `/dev-logs/new`, `/profile/edit` | 307 → `/login?next=...`       |
| `/sitemap.xml`                                 | 열린 경로 + 공개 글·개발 일기 |

- [ ] 방문자 HTML에 `/posts/new`, `/profile/edit`, `/dev-logs/new` 링크가 없다
- [ ] 메인에 서울 날씨와 시간이 표시된다

## 4. 관리자 스모크 (로그인 후)

새 IP면 이메일 인증 코드 단계가 있어 사람이 직접 로그인합니다. 테스트 데이터는 제목·태그에 `[e2e]`를 붙이고 **반드시 끝에 지웁니다.**

- [ ] 로그인 → 헤더에 [작성][프로필][로그아웃]
- [ ] 썸네일을 올려 게시글 작성 → 상세·메인·sitemap 노출
- [ ] 개발 일기 게시
- [ ] 프로필 이미지 업로드·저장 후 이미지 제거로 원복
- [ ] [삭제] 확인 다이얼로그로 글·개발 일기 삭제 → 글 URL이 404
- [ ] 연결 없는 `[e2e]` 태그를 작성 폼의 "사용하지 않는 태그"에서 삭제
- [ ] 로그아웃

## 5. 정리 확인

```sql
select (select count(*) from posts) posts,
       (select count(*) from dev_logs) dev_logs,
       (select count(*) from tags) tags,
       (select count(*) from post_tags) post_tags,
       (select count(*) from dev_log_tags) dev_log_tags,
       (select count(*) from storage.objects where bucket_id = 'thumbnails') storage_objs;
```

- [ ] 스모크 전 상태와 같다 (테스트 데이터가 남지 않았다)
- [ ] `profiles`의 표시 이름·아바타가 원래 값이다

## 알려진 어드바이저 경고 (의도된 것)

- `rls_enabled_no_policy` 5건: 로그인 보안 테이블은 서비스 키 전용 설계라 정책이 없습니다.
- `is_admin()`의 anon·authenticated 실행 경고: RLS 정책이 호출하는 함수이고, 반환값은 호출자 본인의 관리자 여부뿐입니다.
- `admin_verified_sessions_user_id_idx` 미사용: 외래 키 보조 인덱스라 유지합니다.
- `auth_leaked_password_protection`: 현재 플랜(Pro 미만)에서는 켤 수 없어 꺼져 있습니다. Pro 이상으로 올리면 켭니다.

## 수행 기록

| 날짜       | 범위                | 결과                                                                                                     |
| ---------- | ------------------- | -------------------------------------------------------------------------------------------------------- |
| 2026-12-01 | 1~5 전체 (Task 026) | 모두 통과. 누출된 비밀번호 보호만 플랜 제한으로 미적용. 게시글·개발 일기 수정(`?edit=1`)은 점검하지 않음 |
