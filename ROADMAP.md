# profile0919.site 개발 로드맵

관리자 1명만 글을 쓰고 방문자는 읽기만 하는 개인 블로그 겸 개발 일기를, **뼈대 → UI → Supabase 연동 → 검토** 순서로 완성한다.

> 상세 명세(SQL, UI, 기능 ID)는 [docs/PRD.md](docs/PRD.md)가 단일 출처다. 이 문서는 **순서·상태·수락 기준**만 관리한다.

## 개요

profile0919.site는 방문자에게는 읽기 전용 블로그를, 관리자 1인에게는 글·개발 일기·프로필 관리 기능을 제공한다.

- **블로그**: 메인 한 화면(헤더 + 바디)에 태그 사이드바, 게시글 6개/페이지(3열 그리드), 하단 개발 일기 카드 4개
- **날씨·시간 헤더**: 서울(Asia/Seoul) 기준 현재 시각·날짜와 실제 날씨(11종)에 따라 하늘색·구름·안개·비·눈·번개·해 광채가 바뀌는 헤더(메인 페이지만). UI와 Open-Meteo 데이터 계층은 `src/components/weather-header/`로 이식을 마쳐(Task 004) 헤더 통합·보강으로 진행한다(Task 008)
- **관리자 전용 관리**: 미리 Supabase에 등록한 ID/PW 하나만 로그인 가능, 로그인 후 [작성][게시][수정][저장] 노출, 권한은 RLS가 최종 강제

## 현재 상태 (2026-12-01 갱신)

- **로드맵의 모든 Task(001~026)가 완료됐고 프로덕션에 반영돼 있다(2026-12-01).** 게시글·개발 일기 CRUD, 프로필 수정, 관리자 로그인(새 IP 이메일 코드·5회 실패 차단), 날씨 헤더가 모두 실데이터로 동작한다. 남은 것은 사람이 하는 확인 두 가지(날씨 66개 조합의 눈 확인, 중급 모바일 실기기 60fps)와 Pro 플랜 업그레이드 시 켤 누출된 비밀번호 보호뿐이다. 운영 점검 절차는 `docs/operations-checklist.md`에 있다
- 아래 2026-10-18~10-20 기준 항목(임시 자리 표시자 화면, 더미 게이트, 404 경로 등)은 **당시 상태를 남긴 기록**이며 현재와 다르다

- 사이트 정상 동작: `/`, `/robots.txt`, `/sitemap.xml`, `/api/weather` 200, `/posts` → `/` 307, 더미 경로(`/login`, `/dev-logs`, `/posts/new` 등)와 없는 경로 404, apex → www 308
- 화면은 임시 자리 표시자(헤더: 사이트명·버전·테마 토글, 메뉴·Footer 없음 + "로그인 후 보여줄 메인 화면이 들어올 자리입니다")
- Supabase 클라이언트·`src/proxy.ts`·`posts` 테이블(원격 적용, 0행)만 있고 인증·태그·개발 일기·Storage는 없음
- `proxy.ts` 보강(환경 변수 누락·Supabase 오류가 사이트 전체 500으로 번지지 않게)은 `b5b12c8`로 커밋 완료
- PRD가 2026-10-12에 보완돼(헤더 날씨 연출 상세, 게시판 버튼별 CRUD 동작) 이 로드맵에 반영함
- **날씨·시간 헤더 UI와 데이터 계층 구현·이식 완료(2026-10-19)**: `src/components/weather-header/`(날씨 11종 × 시간대 6종, Open-Meteo, 단위 테스트 포함). `/api/weather`는 `src/app/api/weather/route.ts`의 실제 Route Handler이고, 개발 전용 `/weather-header` 미리보기는 `src/app/(dev)/weather-header/page.tsx`다. 조회 지점(서울 고정)은 `siteConfig.weather`(`src/config/weather.ts`)에 모았다. PRD 4.4 SkyHeader·2.1.1을 이 구현 기준으로 갱신했고 Task 005·006·008·017을 이에 맞게 조정함
- `src/proxy.ts` 매처에서 `/api/weather`를 제외함(2026-10-13, 매처 단위 테스트는 Task 003에서 추가). `/api/weather`는 인증·속도 제한이 없는 공개 엔드포인트라는 한계를 PRD 2.1.1에 기록(필요 시 `Cache-Control: s-maxage`로 대응)
- 날씨 구현은 `c49300c`·`7621729`·`c3b299e`로 **main에 반영돼 프로덕션에 `/api/weather`가 공개 중**(2026-10-14 확인, 서울 날씨 JSON 200). 날씨 UI는 어떤 실제 페이지에도 붙지 않았고, `/weather-header`는 Task 003에서 HTTP 404로 바로잡았다(2026-10-18 프로덕션에서 확인)
- `npm run format:check`는 Task 003에서 복구해 로컬에서 통과한다(2026-10-18). 원격 CI도 초록이다(#28·#29). 이전 #27의 e2e 실패는 삭제한 옛 `/posts` 블로그 링크 테스트였다
- **Task 003 완료(2026-10-18)**: 라우트 그룹 `(main)`·`(site)`·`(dev)`와 공용 `PageShell`, 더미 게이트 `assertDevOnly()`(`src/lib/dev-gate.ts`), 빈 라우트 7개, `/posts` 307 리디렉션. - **Task 004 완료(2026-10-19)**: 날씨 모듈을 `src/components/weather-header/`로 이식하고 임시 re-export 배선·`vitest.config.mts`의 `docs/design/**` include·참조 시안을 정리했다. 메인(`/`)과 프로덕션 화면은 변하지 않았다. - **Task 005 완료(2026-10-19)**: `src/lib/data`에 도메인 타입·읽기 함수 8개·쓰기 서버 액션 8개(더미)·더미 데이터를 만들었다. 화면과 프로덕션은 변하지 않았다. - **Task 006 완료(2026-10-19)**: `src/lib`에 요약 발췌·페이지 보정·목록 상태 쿼리 유틸과 Zod 검증 스키마(필드·게시글·개발 일기·프로필 폼)를 추가했다. 화면과 프로덕션은 변하지 않았다. - **Task 007 완료(2026-10-20)**: 헤더를 확장형(프로필 포함)/압축형으로 구현하고 방문자/관리자 분기를 넣었다. - **Task 008 완료(2026-10-20)**: 날씨 하늘을 확장형 헤더에 통합하고(헤더 1개, 상단 바 흰 글자), 출처 링크·글자 대비 어둠 막·reduced-motion·일시정지·모바일 입자 절반을 보강·검증했다. - **Task 009 완료(2026-10-20)**: 읽기 컴포넌트 4종(PostCard·DevLogCard·TagSidebar·Pagination)과 페이지 번호 유틸을 표시 전용으로 만들고 단위 테스트를 추가했다. 어느 페이지에도 연결하지 않아 화면과 프로덕션은 변하지 않았다. - **Task 010 완료(2026-10-20)**: 메인(`/`)에 태그 사이드바·게시글 목록·페이지 번호와 개발 일기 영역을 조립했다. 더미 데이터라 개발 환경에서만 보이고 프로덕션은 기존 임시 화면을 유지한다. - **Task 011 완료(2026-11-17)**: 게시글 상세·개발 일기 목록·상세(마크다운 렌더, 404, [목록으로] 복원)와 `?edit=1` 수정 모드 전환 자리, 관리자 [삭제] 확인 다이얼로그를 만들었다. 더미 데이터라 개발 환경에서만 보이고 프로덕션은 이전과 같다(세 경로 HTTP 404). - **Task 012 완료(2026-11-17)**: `/login`(아이디·비밀번호 폼, idle/submitting/error)과 `/profile/edit`(표시 이름·이미지 선택·미리보기·제거, 변경 시 이탈 확인) 폼 UI를 더미 계층 위에 만들었다. 더미 게이트로 프로덕션은 이전과 같다(두 경로 HTTP 404). - **Task 013 완료(2026-11-17)**: 게시글·개발 일기 작성/수정 폼(썸네일 로컬 미리보기·제목·slug·마크다운 입력/미리보기 탭·TagPicker·GitHub URL)을 `/posts/new`·`/dev-logs/new`와 상세 `?edit=1`에 연결했다. 저장은 더미 액션이라 개발 환경에서만 보이고 프로덕션은 이전과 같다(네 경로 HTTP 404). - **Task 014 완료(2026-11-17)**: 운영 Supabase에 `admin_allowlist`·`is_admin()`·`profiles`·`tags`·`add_tag`·`post_tags`·`dev_logs`·`dev_log_tags`·인덱스·check 제약·`get_post_tag_counts`·RLS·`thumbnails` 버킷과 Storage 정책을 마이그레이션 8개로 적용하고 `database.types.ts`를 재생성했다. 화면과 프로덕션은 변하지 않았다(데이터는 0행). - **Task 015 완료(2026-11-17)**: 관리자 계정 1개를 대시보드에서 등록하고(이메일 확인 완료) 그 계정만 `admin_allowlist`에 시드했다. 사용자 1·익명 0·허용 목록 1행 일치를 확인했고, 테스트 시드로 글 7개·태그 4개를 입력했다(공개 가능한 샘플, 개발 일기는 없음). 화면과 프로덕션은 변하지 않았다. 공개 키 `signUp` 거부 확인은 Task 016 Playwright 테스트에서 한다. - **Task 016 완료(2026-11-17)**: 관리자 로그인(서버 액션 `login`: `signInWithPassword` → `is_admin()` → 허용 목록 밖은 즉시 `signOut` → `profiles` 최초 생성)·로그아웃·`next` 내부 경로 검증, `requireAdmin` 가드(작성·프로필 수정·상세 `?edit=1`), `getViewer` 실구현과 더미 미리보기 제거를 구현하고 `/login`·헤더 로그인/로그아웃 버튼을 프로덕션에 열었다. 작성·프로필·상세 등 더미 경로는 이전처럼 프로덕션 404다. CAPTCHA는 적용하지 않기로 했다. 로그인 → 수정 링크로 수정 모드 진입 → 로그아웃은 사용자가 직접 확인했다. 관리자 세션 주입 E2E는 `.env.local`에 `E2E_ADMIN_EMAIL`·`E2E_ADMIN_PASSWORD`가 없어 아직 실행하지 않았고 CI 결과도 푸시 후 확인한다. - **Task 017 완료(2026-11-21)**: 메인 확장형 헤더 프로필을 `profiles` 실데이터로 표시한다(행 없음·조회 실패·이상한 아바타 주소는 설정값·기본 이미지로 폴백). 날씨 API가 느리거나 실패해도 프로필·헤더가 막히지 않는 E2E를 추가했다. 프로덕션 확인은 푸시 후 한다. - **Task 018 완료(2026-11-21, 코드·테스트)**: 메인(`/`) 게시글 영역과 게시글 상세(`/posts/[slug]`)를 `posts`·`tags` 실데이터로 바꾸고 프로덕션에 열었다(태그별 개수·필터·6개/페이지·상세·사이트맵 글 URL). 개발 일기 영역·`?edit=1`·관리자 [수정]/[삭제]는 프로덕션에서 계속 닫혀 있다. 프로덕션 확인은 푸시 후 한다. - **Task 019 완료(2026-11-21)**: 메인 하단 개발 일기 영역·`/dev-logs`·`/dev-logs/[id]`를 `dev_logs`·`dev_log_tags` 실데이터로 바꾸고 프로덕션에 열었다(최신 4개·4개/페이지·태그 칩·GitHub 링크·[목록으로] page 복원·사이트맵). 작성(`/dev-logs/new`)·`?edit=1`·관리자 [게시]/[수정]/[삭제]는 프로덕션에서 계속 닫혀 있다. 프로덕션(www.profile0919.site)에서 확인했다. - **Task 020 완료(2026-11-22, 코드·테스트)**: 쓰기 공통 기반을 만들었다. 브라우저가 Storage(`thumbnails` 버킷)로 이미지를 직접 올리는 모듈(`src/lib/storage/`)과 저장 시 업로드·정리 순서(`saveWithImage`), 게시글·개발 일기 폼의 업로드 연결, `createTag`의 `add_tag` 실연동을 구현했다. 저장 액션은 아직 더미라 작성·수정 폼은 계속 프로덕션 404이고 화면·프로덕션은 변하지 않았다. - **Task 021 완료(2026-11-23)**: 게시글 작성(`save_post`·`createPost`, `/posts/new` 프로덕션 개방)·읽기 노출 검증·수정(`updatePost`, 상세 `?edit=1` 개방)·삭제(`deletePost`, Storage 정리)를 실연동해 게시글 CRUD를 프로덕션에 열었다. Task 022(개발 일기 작성·수정·삭제)는 진행 중이다. - **Task 022-C 완료(2026-11-30)**: `save_dev_log`·`createDevLog` 실연동과 `/dev-logs/new`·[게시] 프로덕션 개방(수정·삭제는 22-U·22-D 전까지 닫혀 있음). - **Task 022-R 완료(2026-11-30)**: 게시한 개발 일기가 상세·메인 영역·목록·sitemap에 맞게 나타나고 마지막 페이지 부분 표시·`page` 복원이 동작함을 E2E와 단위 테스트로 검증했다(읽기 코드 결함 없음, 코드 변경 없음). - **Task 022-U 완료(2026-11-30)**: `save_dev_log` 수정 분기 검증과 `updateDevLog` 실연동, 개발 일기 상세 `?edit=1`·[수정]의 프로덕션 개방(상세 [삭제]는 22-D 전까지 닫혀 있음). - **Task 022-D 완료(2026-11-30)**: `deleteDevLog` 실연동과 상세 [삭제]의 프로덕션 개방으로 개발 일기 CRUD가 모두 열렸다(Task 022 완료). - **Task 023 완료(2026-11-30)**: `updateProfile` 실연동(이미지 업로드·이전 이미지 정리 포함)과 `/profile/edit`의 프로덕션 개방으로 마지막 더미 쓰기 액션이 실연동됐다. **Task 024(통합 테스트·보안 점검)는 날씨 시각·60fps 수동 확인만 남기고 완료(2026-11-30)** - **Task 025 완료(2026-11-30)**: 더미 데이터·게이트 정리, 연결 없는 태그 삭제(`delete_unused_tag`·`deleteTag`·폼의 [삭제])와 접근성·반응형 점검 및 결함 2건 수정, 날씨 값 확정. 푸시를 마쳤다(`origin/main`과 동일). **운영 DB의 더미 콘텐츠(시드 글 7·개발 일기 5·태그)는 사용자가 모두 삭제해 현재 비어 있다**(아래 Task 025 메모의 현재 기준 참고). - **Task 026 완료(2026-12-01)**: 설정 재확인(누출된 비밀번호 보호는 Pro 플랜 제한으로 미적용), Open-Meteo 출처 표기·약관 재확인, 운영 스모크(로그인·작성·업로드·프로필 수정·날씨·삭제, 테스트 데이터 정리 확인)를 마치고 README·CLAUDE.md를 갱신했다. 로드맵의 모든 Task가 끝났다.
- **번호 체계 정비(2026-10-18)**: 구 Task 007(날씨)을 이식(Task 004)과 통합·보강·검증(Task 008)으로 나누고 번호를 실행 순서와 일치시켰다(예외 규칙 폐지). 구 번호와의 대응은 아래 "번호 변경 이력"에 있다
- **조치 A(2026-10-20)**: Task 007 커밋이 이미 `origin/main`에 있어 새 헤더(기본 프로필, 버전 표시 제거)가 게이트 없이 프로덕션에 노출됐다. 되돌리거나 가리지 않고 Task 008로 날씨 하늘을 채우는 방향을 택했다
- **개발 방식(2026-10-14 확정)**: 브랜치 없이 main에서 로드맵 순서대로 커밋·푸시한다. 프로덕션 보호는 아래 "배포 정책"의 더미 게이트로 한다
- PRD 4.4 ⑧ "보강"(글자 대비, reduced-motion 정적 대체, 일시정지, 모바일 입자 절반, 출처 표기)은 Task 008에서 모두 처리했다. 남은 것은 실제 중급 모바일 기기 60fps 확인뿐이며, Task 024·025·026에서 계속 이월됐다(사용자가 직접 확인)

## 개발 워크플로우

1. **작업 계획**: 코드베이스 현재 상태를 확인하고, 이 문서에서 다음 Task와 선행 Task 완료 여부를 확인
2. **작업 생성**: Task의 체크리스트와 수락 기준을 확인하고, PRD의 해당 절을 읽는다
3. **작업 구현**: 체크리스트 순서대로 구현하고 Task마다 `npm run lint`, `npm run typecheck`, `npm run test` 실행. 로그인·저장 같은 비즈니스 로직 Task는 Playwright MCP로 E2E 확인. **푸시 전에는 `npm run check`와 `npm run format:check`를 통과시키고, 푸시 후에는 CI와 Vercel 배포 결과를 확인한다**
4. **로드맵 업데이트**: 완료한 Task를 ✅로 표시하고 Phase 전체가 끝나면 Phase 제목에도 ✅ 표시

### 상태 표시 규칙

- Phase 제목 뒤 ✅: 모든 Task 완료 / Task 제목 뒤 ✅ - 완료: 완료한 작업 / `- 우선순위`: 다음에 착수할 작업
- 병렬 가능: Task 005 ↔ 006, Task 018 ↔ 019
- **Task 번호는 실행 순서와 같다**(예외 없음). 하위 단계는 `008-1`처럼 Task 번호에 붙여 쓴다. PRD 5.2의 Phase 번호는 로드맵 Phase와 별개 체계이므로 "PRD 5.2의 Phase 4"처럼 구분해 쓴다

### 번호 변경 이력 (2026-10-18)

과거 커밋 메시지·메모에 구 번호가 남아 있을 수 있어 대응표를 둔다. Task 000~003은 바뀌지 않았다.

| 구 번호               | 신 번호               | 이름                                    |
| --------------------- | --------------------- | --------------------------------------- |
| 007-1                 | 004                   | 날씨 모듈 이식 (독립 Task로 분리)       |
| 004                   | 005                   | 타입·데이터 접근 계층·더미 데이터       |
| 005                   | 006                   | 순수 유틸·검증 스키마                   |
| 006                   | 007                   | 공통 UI 기초·헤더                       |
| 007-2 / 007-3 / 007-4 | 008-1 / 008-2 / 008-3 | 날씨 헤더 통합 / 보강 / 검증            |
| 008 ~ 019             | 009 ~ 020             | 읽기 컴포넌트 ~ 이미지 직접 업로드·태그 |
| 020 (20-C/R/U/D)      | 021 (21-C/R/U/D)      | 게시글 작성·수정·삭제                   |
| 021 (21-C/R/U/D)      | 022 (22-C/R/U/D)      | 개발 일기 작성·수정·삭제                |
| 022 ~ 025             | 023 ~ 026             | 프로필 수정 저장 ~ 운영 점검·문서       |

### 배포 정책

- **브랜치 없이 main에서 직접 개발한다.** 실사이트(www.profile0919.site)가 이미 배포돼 있고 main 푸시가 곧 프로덕션 배포이므로 Vercel Preview는 쓰지 않는다. 로드맵 순서대로 Task(또는 하위 단계)를 끝낸 뒤 푸시한다. 커밋은 잘게 나눠도 된다.
- **푸시 전**: `npm run check`(lint·typecheck·test·build)와 `npm run format:check`를 로컬에서 통과시킨다. CI는 푸시 후에 돌아 배포를 막지 못한다. **푸시 후**: CI와 Vercel 배포 결과를 확인한다. 문서와 사용자에게 보이지 않는 코드는 바로 푸시해도 된다.
- **롤백**: Vercel의 이전 배포로 되돌리거나(Instant Rollback) `git revert`한다. DB 변경은 코드 롤백으로 되돌아가지 않으므로 마이그레이션은 별도로 되돌림 계획을 둔다(Task 014).
- **더미 게이트(프로덕션 보호)**: Phase 2~4의 화면은 더미 데이터를 쓰므로 푸시하면 실사이트에 더미가 보일 수 있다. 이를 막기 위해 **더미 기반 경로는 프로덕션(`NODE_ENV=production`)에서 `notFound()`로 닫고 개발 환경에서만 연다.** 판정은 `src/lib/dev-gate.ts`의 `assertDevOnly()` 한 곳에 모은다(환경변수는 만들지 않는다). HTTP 404가 되려면 Suspense·`loading.tsx` 경계 바깥(layout, 또는 `loading.tsx`가 없는 세그먼트의 page 최상단)에서 호출해야 한다. 프로덕션은 Phase 6 전까지 현재 임시 화면을 유지하며, 실데이터·가드가 붙는 Task의 수락 기준을 통과하면 해당 경로의 게이트를 해제한다.

  | 대상                                                             | 게이트 해제 시점                                                                                               |
  | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
  | 새 헤더(확장형·압축형, `profiles` 실데이터 프로필 + 설정값 폴백) | 게이트 없음(Task 007 푸시로 이미 노출, 조치 A). 날씨 하늘은 Task 008, 실데이터 프로필은 Task 017 푸시로 채워짐 |
  | `/` 본문(개발 일기 영역 제외), `/posts/[slug]`                   | Task 018                                                                                                       |
  | `/dev-logs`, `/dev-logs/[id]`                                    | Task 019                                                                                                       |
  | `/login`, 헤더 [로그인]·관리자 버튼                              | Task 016                                                                                                       |
  | `/posts/new`                                                     | Task 021-C                                                                                                     |
  | `/dev-logs/new`                                                  | Task 022-C                                                                                                     |
  | `?edit=1` 수정 모드                                              | Task 021-U, 022-U                                                                                              |
  | `/profile/edit`                                                  | Task 023                                                                                                       |
  | 게이트 코드·더미 데이터 제거                                     | Task 025 완료(더미 데이터 삭제, 게이트는 `/weather-header` 전용 `assertDevOnly`만 유지)                        |

- **CI의 E2E는 프로덕션 빌드로 실행**(`playwright.config.ts`)되므로 게이트로 닫힌 경로는 CI에서 404다. 더미 UI의 E2E는 로컬(개발 서버)에서 확인하고, CI에는 프로덕션에 열린 경로만 넣는다. 인증·쓰기 E2E(Task 016, 021~)는 CI에 Supabase 시크릿과 관리자 계정이 없어 로컬 전용으로 두거나 CI에서 제외한다(착수 전 결정 항목).
- **더미 → 실데이터 교체는 데이터 접근 계층 한 곳에서만** 한다(Task 005). 컴포넌트는 props 기반 표현 전용으로 만들어 교체 영향이 없게 한다. **쓰기 서버 액션의 시그니처와 반환 형태도 같은 계층에 둔다.** 폼(Task 013)이 더미 액션을 호출하다가 Task 021·022에서 실구현으로 교체된다.
- **예외: 날씨는 처음부터 실제 API를 쓴다.** Open-Meteo는 키·계정이 필요 없고 `/api/weather`가 이미 구현돼 있어 날씨 더미 데이터와 `getWeather` 더미는 만들지 않는다(`forceWeather`/`forceTime` 미리보기로 조합을 확인). 단 날씨 UI를 실제 페이지에 노출하기 전에 **출처 표기(CC BY 4.0)** 를 반드시 넣는다(Task 008-1).
- **관리자 상태 더미 미리보기(`getViewer` 더미 전환)는 개발 전용**이다. 프로덕션에서는 항상 방문자 상태로 보인다.

---

## 개발 단계

### Phase 0: 기반 구축 ✅

- **Task 000: 프로젝트 세팅** ✅ - 완료
  - ✅ Next.js 16, TypeScript, Tailwind v4, shadcn/ui(base-nova), ESLint/Prettier, Vitest, Playwright 구성
  - ✅ 전역 레이아웃, 테마 토글, 404/오류/로딩, robots·sitemap

- **Task 001: Supabase 연동과 배포 연결** ✅ - 완료
  - ✅ Supabase 서버·브라우저 클라이언트, `proxy.ts` 세션 갱신
  - ✅ `posts` 마이그레이션 원격 적용(0행), Vercel 배포와 도메인(www.profile0919.site) 연결

- **Task 002: 배포 복구** ✅ - 완료
  - ✅ Vercel Production에 Supabase 환경 변수 등록 후 재배포, 사이트 정상 확인

### Phase 1: 기본 베이스 뼈대 설계

- **Task 003: 라우트·레이아웃 골격** ✅ - 완료
  - ✅ `proxy.ts` 보강 커밋·푸시(`b5b12c8`)
  - ✅ 라우트 그룹 구성(`(main)`·`(site)`·`(dev)` + 공용 `PageShell`, 2026-10-18): 메인 = 확장형 헤더, 그 외 = 압축형 헤더. 루트 `layout.tsx`에서 `Header`·`Footer`를 빼고 그룹 레이아웃으로 옮겼으며, 404·오류 화면은 압축형 헤더를 직접 렌더링한다(PRD 2.1)
  - ✅ PRD 2.2의 모든 라우트에 빈 페이지 생성(`/`, `/posts/[slug]`, `/posts/new`, `/dev-logs`, `/dev-logs/[id]`, `/dev-logs/new`, `/login`, `/profile/edit`). 수정 화면은 별도 `/edit` 라우트 없이 상세 URL의 `?edit=1`로 처리한다
  - ✅ `/posts` → `/` 리디렉션(처음엔 307), Footer 제거, `NAV_LINKS` 정리
  - ✅ **기존 테스트 갱신**: 위 변경으로 `e2e/smoke.spec.ts`(블로그 링크 이동, `/posts`의 `aria-current`, sitemap의 `/posts`)와 `src/components/footer.test.tsx`가 깨지므로 새 구조에 맞게 고치거나 삭제한다
  - ✅ `src/proxy.ts` 매처에서 `api/weather` 제외(폴링마다 세션 갱신이 돌지 않게, 2026-10-13 수정. 실제 제외 여부는 아래 매처 단위 테스트로 확인)
  - ✅ 날씨용 라우트 정리: `/api/weather`(공개 GET)와 개발 전용 `/weather-header`가 `sitemap`·내비게이션 대상이 아님을 확인
  - ✅ **CI 복구**: `npm run format:check` 실패 파일 정리 — `docs/PRD.md`는 포맷만 하는 단독 커밋, 생성 파일 `src/lib/supabase/database.types.ts`는 `.prettierignore`에 추가, 참조 HTML(`weather-header.reference.dc.html`)은 Task 004에서 삭제할 때까지 무시. 푸시 후 CI가 초록인지 확인(원격 CI #28·#29 초록 확인, 2026-10-18)
  - ✅ **더미 게이트 헬퍼** 한 곳(프로덕션이면 `notFound()`)을 만들고 더미 기반 빈 페이지에 적용, 프로덕션 빌드에서 더미 경로가 **HTTP 404**인지 확인(루트 `loading.tsx` 때문에 화면은 404인데 상태 코드가 200이 되는 문제를 함께 해결)
  - ✅ `/weather-header`의 프로덕션 **HTTP 상태 코드가 200**인 원인을 확인해 404로 바로잡기(원인은 루트 `loading.tsx`의 Suspense 경계로 확인했고 해결함)
  - ✅ `src/proxy.test.ts`: 매처가 `/api/weather`는 제외하고 `/api/weatherx`·`/posts`·`/login`은 대상으로 두는지 단위 테스트(`proxy.ts`가 `next/server`를 import하므로 jsdom이 아니라 node 환경으로 실행)
  - ✅ `/api/weather` 응답에 `Set-Cookie`가 붙지 않는지 확인(공개 캐시 도입의 전제 조건)
  - ✅ (수동) **Supabase 신규 가입 허용 끄기·다른 provider·익명 로그인 끄기**: 사이트가 이미 공개돼 있어 구 Task 014(현 Task 015)에서 앞당겼다(2026-10-18 대시보드 확인: 신규 가입·익명 로그인 꺼짐, Email만 Enabled)
  - 구현 메모(2026-10-18): 루트 `loading.tsx`를 **삭제**했다(Suspense 경계 안에서는 `notFound()`가 HTTP 200이 되므로, 로딩 UI는 데이터를 가져오는 세그먼트에만 둔다). 사이트맵은 열린 경로만 담는 `SITEMAP_PATHS=["/"]`로 대체했고 `/dev-logs`는 Task 019에서 추가한다. 게이트된 경로의 서버 HTML은 기본 오류 문서이며 hydration 후 404 화면이 뜬다. 원격 CI(#28·#29)는 초록이다. 이전 #27의 e2e 실패는 삭제한 옛 `/posts` 블로그 링크 테스트 때문이었다
  - 수락: 개발 환경에서 모든 라우트가 열리고, 프로덕션에서는 더미 경로가 404이며 `/`는 현재 임시 화면을 유지한다. `npm run check`와 `npm run format:check` 통과, CI(lint·format·typecheck·test·build·e2e) 초록
  - 참조: PRD 2.1, 2.1.1, 2.2

- **Task 004: 날씨 모듈 이식** (F016) ✅ - 완료
  - 날씨 UI와 데이터 계층(Open-Meteo, `/api/weather`, 날씨 11종 × 시간대 6종)은 이미 구현돼 있었고, 이 Task는 새로 만들지 않고 **`src/`로 옮기고 임시 배선을 정리**했다. 메인 페이지와 프로덕션 화면에는 **변화가 없다**. 날씨를 헤더에 끼워 넣는 작업은 Task 008에서 한다.
  - 모듈은 다른 프로젝트 코드에 의존하지 않고 조회 지점 상수(`@/config/weather`)만 가져다 쓴다. 먼저 `src/`에 두어 이후 헤더 골격(Task 007)이 날씨 컴포넌트의 실제 크기·props를 보고 자리를 잡을 수 있다.
  - ✅ `docs/design/weather-header/`를 `git mv`로 `src/components/weather-header/`에 이동(테스트·CSS 모듈 포함)하고 `src/app/api/weather/route.ts`를 re-export에서 실제 Route Handler로 교체
  - ✅ 개발 전용 미리보기 `src/app/(dev)/weather-header`는 유지. 게이트는 `(dev)/layout.tsx`의 `assertDevOnly()`가 맡으므로 미리보기 페이지 안의 중복 `notFound()`를 제거하고, `PageShell`의 `<main>`과 중첩되던 `<main>`을 `<div>`로 바꿨다. `vitest.config.mts`의 `docs/design/**` include 제거
  - ✅ 좌표·표시명·타임존을 `siteConfig.weather`(서울 고정)로 이동하고 `route.ts`·`open-meteo.ts`·`scene.ts`·`classify.ts`의 임시 상수 제거. 클라이언트 코드가 `siteConfig` 전체(환경 변수 의존)를 가져오지 않도록 정적 값은 `src/config/weather.ts`에 두고 `siteConfig.weather`가 이를 참조한다
  - ✅ 디자인 시안 `docs/design/weather-header.reference.dc.html` 삭제(사용자 확인 후)와 `.prettierignore`의 시안 항목 제거
  - ✅ **CLAUDE.md 아키텍처 절 갱신**: `src/components/weather-header/`, `/api/weather`, `siteConfig.weather`, Open-Meteo 키 불필요
  - 수락: `npm run check`와 `npm run format:check` 통과, `/weather-header`의 66개 조합이 이식 전과 같게 보이고 프로덕션에서는 HTTP 404이며, `/api/weather`가 프로덕션에서 이전과 같은 응답을 주고, `src/`가 `docs/design`을 import하지 않는다. 메인 페이지(`/`)는 변하지 않는다
  - 참조: PRD 2.1.1, 4.4 SkyHeader

- **Task 005: 타입·데이터 접근 계층·더미 데이터** ✅ - 완료
  - ✅ Post / Tag / DevLog / Profile / Viewer 타입 정의(PRD 2.3 ERD 필드 기준, `src/lib/data/types.ts`). 날씨 타입(`WeatherPayload`, `WeatherKey`)은 `src/components/weather-header/types.ts`에 이미 있으므로 새로 만들지 않는다
  - ✅ 읽기 함수 시그니처: `getPosts`, `getPost`(slug 단건), `getTags`, `getTagCounts`, `getDevLogs`, `getDevLog`(id 단건), `getProfile`, `getViewer` (날씨는 데이터 접근 계층이 아니라 `/api/weather` + `useWeather` 훅). `getViewer` 더미는 방문자 고정이고 전환 지점은 `resolveDummyViewer()` 한 곳(Task 007에서 개발 전용 미리보기 연결)
  - ✅ 쓰기 서버 액션 시그니처 8개(`createPost`·`updatePost`·`deletePost`, `createDevLog`·`updateDevLog`·`deleteDevLog`, `createTag`, `updateProfile`)와 통일 반환 형태 `{ok:true,data} | {ok:false,error:{code,message,fieldErrors?}}`, 더미 구현(`src/lib/data/actions.ts`)
  - ✅ 더미 데이터: 글 11개, 태그 6개, 개발 일기 5개(GitHub 링크 있는 것·없는 것 포함), 프로필 1개(`src/lib/data/dummy/`)
  - ✅ 단일 진입점 `@/lib/data`(타입·읽기 함수), 액션은 `@/lib/data/actions`. 더미 함수에는 `assertDevOnly()`를 넣지 않고 라우트 게이트에 의존한다
  - 수락: 모든 페이지는 읽기를, 모든 쓰기 버튼은 쓰기를 이 계층의 시그니처로만 호출한다. 더미 데이터를 쓰는 경로는 프로덕션에서 닫힌다(더미 게이트)
  - 참조: PRD 2.3, 4.4 게시글·개발 일기 서버 액션

- **Task 006: 순수 유틸·검증 스키마** ✅ - 완료
  - ✅ 본문 요약 발췌(`src/lib/text/excerpt.ts`, 마크다운 기호 제거), 페이지 번호 보정(`src/lib/pagination.ts`: `clampPage`·`PAGE_SIZE`를 `reads.ts`에서 옮겨 공용화, `@/lib/data`의 export는 유지)
  - ✅ 목록 상태(`tag`/`page`) 파싱·보정(잘못된 값은 무시)과 상세 링크용 쿼리 생성·복원(`src/lib/list-state.ts`)
  - ✅ Zod 스키마(`src/lib/validation/fields.ts`): slug(예약어 `new` 불가), 태그(1~20자, 글당 최대 10개), 표시 이름(1~30자), GitHub URL(`https://github.com/`). `zod`를 직접 의존성으로 추가
  - ✅ 게시글·개발 일기·프로필 폼 스키마와 `zodErrorToFieldErrors`(`post.ts`·`dev-log.ts`·`profile.ts`·`errors.ts`): 클라이언트 폼과 서버 액션이 공용으로 사용. 출력 타입이 `PostInput`·`DevLogInput`·`ProfileInput`과 같음을 타입 테스트로 확인. 서버 액션 더미에는 아직 연결하지 않고 Task 021·022에서 연결한다
  - 구현 메모(2026-10-19): `SLUG_MAX=100`·`URL_MAX=2048`은 PRD에 수치가 없어 정한 값이다(DB check에는 없음). 썸네일 URL이 이 버킷 경로인지는 Task 020·021에서 검증한다
  - 날씨 관련 순수 함수(WMO 코드 분류, 시간대 판정, 낮/밤·일출·일몰 변환, 하늘색, 효과 요소 생성)는 `src/components/weather-header/`의 `classify.ts`·`theme.ts`·`scene.ts`·`effects.ts`에 구현·테스트돼 있어 이 Task에서 다시 만들지 않는다(Task 004에서 이식)
  - 테스트: Vitest 단위 테스트(경계값 포함: 페이지 번호 보정, 잘못된 쿼리 값, 예약어 slug)
  - 참조: PRD 4.1, 4.4 게시글·개발 일기 서버 액션

### Phase 2: UI 프론트 ① 공통 컴포넌트

- **Task 007: 공통 UI 기초·헤더** (F013, F014, F017) ✅ - 완료
  - ✅ shadcn 컴포넌트 재추가(dialog, textarea, badge), React Hook Form 설치(`@hookform/resolvers`는 6.0.0이 peer 충돌(ERESOLVE)이라 5.x 사용)
  - ✅ 헤더 확장형/압축형: 좌 사이트명 + 테마 토글, 우 [로그인] 또는 [작성][프로필][로그아웃]. **중앙 프로필 이미지·이름은 메인(확장형)에서만 표시**하고 압축형은 표시·조회하지 않는다(2026-10-20 결정, PRD US-G1·F017 반영)
  - ✅ 확장형은 높이를 px로 고정하지 않고 마운트 전·로딩 중에도 같은 크기의 자리를 유지하는 구조(PRD 4.4 헤더·SkyHeader ⑧), 압축형은 `h-16` 내외로 둬 화면 전환 시 레이아웃이 밀리지 않게 한다. 날씨 하늘 자체는 Task 004에서 이식하고 Task 008에서 이 확장형에 끼운다. 지금은 상단 바(`h-16`) 아래에 `h-[136px]` 빈 자리(`data-header-slot`)를 두어 합계가 `WeatherHeader`의 `min-h-[200px]`와 같다
  - ✅ `getViewer` 더미로 방문자/관리자 상태 전환 미리보기(**개발 전용**, 프로덕션은 항상 방문자 상태). 프로덕션에 노출되는 헤더의 프로필은 `siteConfig` 폴백 값(더미 아님)을 쓴다. 구현: `dev-viewer` 쿠키 + 개발 전용 토글(`DevViewerToggle`), 프로덕션은 쿠키를 읽지 않는다
  - ✅ `siteConfig.profile`(이름·기본 이미지) 추가와 기본 프로필 이미지 파일을 `public/`에 준비(현재 `public/`은 비어 있음). 프로덕션 헤더의 폴백 프로필에 필요하다(`src/config/profile.ts`, `public/default-avatar.svg` 임시 SVG)
  - ✅ 새 헤더는 게이트 뒤에서 개발하고 프로덕션 노출은 Task 008-2 푸시 시점에 하기로 했으나, 구현상 게이트가 없어 Task 007 푸시로 이미 노출됐다(조치 A, 2026-10-20). 방문자 헤더의 [로그인] 링크는 `/login`이 닫혀 있는 동안(Task 016 전) 프로덕션에서 숨긴다
  - 구현 메모(2026-10-20): `Header`(async, 뷰어·프로필 조회)와 표시 전용 `HeaderView`로 나눴다(`error.tsx`가 클라이언트 컴포넌트라 async 컴포넌트를 쓸 수 없음). 프로덕션 방문자 검증 E2E는 프로덕션 빌드(CI)에서만 돈다
  - 수락: 방문자 상태 HTML에 관리 버튼이 없다 (E2E로 확인)
  - 참조: PRD 4.4 헤더

- **Task 008: 날씨·시간 헤더 통합·보강·검증** (F016) ✅ - 완료
  - Task 004에서 `src/`로 옮긴 날씨 모듈을 Task 007의 확장형 헤더 골격에 끼워 넣고, 부족한 요건을 보강해 검증했다. **008-1과 008-2는 한 푸시 단위**(커밋은 나눴고 푸시는 008-2 완료 후)다. 규칙은 PRD 4.4 SkyHeader, 같은 항목 목록은 PRD 5.2의 Phase 4(날씨·시간 헤더)다.
  - **008-1 헤더 통합** ✅
    - ✅ `WeatherScene`이 시각·날씨 장면을 한 번만 계산해 Context로 `SkyBackground`(효과·어둠 막)와 `WeatherInfo`(시계·날씨)에 나눠 준다. 확장형 `HeaderView`는 `<header>` 하나 안에서 하늘(`Sky`) 위에 상단 바(흰 글자, `on-sky` 스타일)와 정보 영역 슬롯을 조합한다. 날씨 코드는 `Header`(서버)가 확장형에서만 넘겨 압축형·`error.tsx` 번들에 섞이지 않는다. 미리보기 `/weather-header`는 같은 `WeatherHeader`(div 루트)로 66개를 유지한다
    - ✅ "Weather data by Open-Meteo.com" 출처 링크(CC BY 4.0, 확장형 하단, 새 탭 `noopener noreferrer`)
    - ✅ 수락: 메인에서만 날씨가 보이고 다른 페이지는 `/api/weather`를 호출하지 않는다(E2E). 확장형 높이는 데스크톱 236px·모바일 322px이며 날씨 응답을 늦춰도 CLS 0.0001~0.0006
  - **008-2 보강** ✅
    - ✅ 글자 대비: 어둠 막 방식 선택. 막이 없으면 66개 중 43개가 작은 글자 4.5:1 미달(최악 1.96:1)이라, 조합별로 필요한 만큼(위 0 → 아래 최대 약 0.37)의 검은 그라디언트 막을 얹는다(`contrast.ts`, 단위 테스트로 66개 모두 보증). 하늘색 조정은 쓰지 않았다
    - ✅ `prefers-reduced-motion`: 입자·번개를 렌더하지 않는 정적 장면 (`use-media-query.ts`)
    - ✅ 탭 숨김·화면 밖(IntersectionObserver) 일시정지(입자 애니메이션·시계 틱, `use-paused.ts`)와 `contain: paint`, 모바일(폭 640px 이하) 비·눈 입자 절반(`buildEffects(weather, particleScale)`). 입자 상한은 현재 값(소나기 140, 모바일 70)으로 확정
    - ✅ 소나기 조합에서 모바일·데스크톱 모두 CPU 4배 스로틀링에서도 rAF 60fps(개발 서버·데스크톱 크롬 측정). **실제 중급 모바일 기기 확인은 Task 025로 넘긴다**
  - **008-3 검증** ✅
    - ✅ 컴포넌트 테스트(`weather-header.test.tsx`, `effects.test.ts`, `contrast.test.ts`): 66개 조합 `data-*`, 마운트 전 자리(SSR), API 실패 폴백, reduced-motion, 모바일 절반, 일시정지, 대비
    - ✅ `/weather-header` 미리보기 확인, `e2e/weather-header.spec.ts`: `page.route`·`page.clock`으로 맑음 낮·비 오는 밤·일출 전후 해/달 아이콘·502 폴백 확인
    - 푸시 후 프로덕션 확인(메인 표시·출처 링크·다른 페이지 `/api/weather` 미호출·`Set-Cookie` 없음)은 푸시 뒤에 한다
  - 구현 메모(2026-10-20): `PRD 4.4 ⑩ 개선 후보`는 MVP에서 제외했고 `/api/weather` 응답에 출처 필드는 넣지 않았다. 아침 하늘 아래쪽은 어둠 막 때문에 약간 갈색빛이 되며, 더 밝게 보고 싶으면 하늘색 조정(대안)을 쓸 수 있다
  - 참조: PRD 2.1.1, 4.4 SkyHeader ①~⑩, 5.2의 Phase 4

- **Task 009: 읽기 컴포넌트** ✅ - 완료
  - ✅ PostCard(썸네일·제목·3줄 요약·날짜), DevLogCard(태그 칩 최대 3개 + "+n", GitHub 링크, 제목 링크를 카드 전체로 확장해 앵커 중첩 회피)
  - ✅ TagSidebar("전체 보기 N" + 태그별 개수, 기본 선택), Pagination(번호·이전·다음, 현재 주변만 번호로 표시하는 `getPageWindow`)
  - ✅ PostCard 링크가 현재 목록의 `tag`/`page`를 쿼리로 함께 전달(상세 [목록으로] 복원용), DevLogCard는 `page`만 전달, Pagination [이전]/[다음]은 첫·마지막 페이지에서 비활성(`aria-disabled`)
  - ✅ 공용 `ThumbnailImage`(썸네일이 없거나 불러오지 못하면 `public/default-thumbnail.svg`), 날짜 포맷 `formatPostDate`(`src/lib/format-date.ts`, 서울 기준 ko-KR)
  - 구현 메모(2026-10-20): 컴포넌트는 표시 전용이라 어느 페이지에도 연결하지 않았다(프로덕션 화면 불변, 배치는 Task 010). 쿼리가 붙은 동적 href는 `typedRoutes` 때문에 `as Route` 캐스팅이 필요하다. 설치된 lucide-react에 GitHub 로고 아이콘이 없어 "GitHub" 글자와 `ExternalLink` 아이콘을 쓴다. 더미 썸네일(`/dummy/post-N.png`) 파일은 없으므로 Task 010 미리보기에서는 불러오기 실패로 기본 이미지가 보인다. 모바일 칩 전환은 클래스만 단위 테스트로 확인했고 실제 화면은 Task 010에서 확인한다
  - 수락: 모바일에서 사이드바가 칩 목록으로 바뀐다(CSS 반응형 클래스로 구현, 화면 확인은 Task 010)
  - 참조: PRD 4.1 목록 상태 유지, 4.4

### Phase 3: UI 프론트 ② 페이지

- **Task 010: 메인 페이지** (F001, F002, F018) ✅ - 완료
  - ✅ 좌 태그 사이드바 + 중앙 게시글 6개/페이지(3열 그리드·테두리 없는 카드) + 하단 페이지 번호(`PostListSection`). 2026-11-17에 예시 블로그 구성으로 4→6개로 변경
  - ✅ 게시글 아래 개발 일기 영역(최신 4개 그리드, 4개 미만이면 있는 만큼, 제목 링크(→ /dev-logs), 관리자 [게시] 자리)(`DevLogSection`)
  - ✅ `?tag`, `?page` 서버 렌더링, 빈·로딩 상태, 카드 링크의 `tag`/`page` 쿼리 전달
  - ✅ 최신순 정렬(동점 정렬 포함), 범위를 벗어난 `page` 보정, 존재하지 않는 태그는 빈 상태와 동일 처리
  - 프로덕션에서는 더미 게이트로 닫힌 채 두고, `/` 본문은 Task 018·019에서 실데이터로 열린다
  - 수락: 태그 클릭 시 해당 태그 글만 보이고 1페이지로 돌아간다 ✅
  - 구현 메모(2026-10-20): `/`는 404가 아니라 임시 화면(`MainPlaceholder`, HTTP 200)으로 분기해야 해서 `assertDevOnly()` 대신 `isDevOnlyOpen()`을 쓴다. 두 영역은 각각 Suspense·오류 경계(`SectionErrorBoundary`)로 감싸 한쪽 실패가 다른 쪽에 번지지 않는다. 모바일 1열 그리드는 `grid-cols-[minmax(0,1fr)]`로 지정해야 한다(없으면 태그 칩 목록이 열을 밀어 페이지가 가로로 넘친다). 본문에 태그·페이지 `<nav>`가 생겨 smoke의 "헤더에 네비게이션 없음" 검사를 banner 범위로 좁혔다. 더미 썸네일 404는 예상된 동작이다. 메인 E2E(`e2e/main-page.spec.ts`)는 개발 서버 전용이라 CI에서는 skip한다
  - 참조: PRD 4.5 메인 페이지

- **Task 011: 게시글 상세·개발 일기 페이지** (F003, F006) ✅ - 완료
  - ✅ 게시글 상세(`/posts/[slug]`): 썸네일·제목·작성/수정일·태그 칩(`/?tag=` 링크)·마크다운 본문(`react-markdown` + `remark-gfm`, 원시 HTML 비허용), 없는 slug는 HTTP 404, 관리자에게만 맨 아래 [수정]/[삭제]를 서버에서 렌더
  - ✅ 상세 상단 [목록으로]: 전달된 `tag`/`page`를 복원(직접 접근이면 기본 목록) — `buildBackHref`
  - ✅ 개발 일기 목록(`/dev-logs`, 4개/페이지, 범위를 벗어난 page 보정, 관리자 [게시], 빈 상태)과 상세(`/dev-logs/[id]`: 썸네일은 있을 때만, 표시 전용 태그, GitHub 새 탭 링크, 맨 아래 관리자 [수정]/[삭제], [목록으로]는 `page`만 복원)
  - ✅ **수정 모드 전환**: 관리자가 `?edit=1`로 들어오면 같은 URL에서 읽기 뷰 대신 `EditModePlaceholder`를 서버에서 렌더. 수정 모드에서는 [목록으로]·[수정]·[삭제]가 없고 [취소]는 `edit`만 제거(`tag`/`page` 유지), 응답은 `noindex`. 폼은 Task 013에서 이 자리에 채운다
  - ✅ 관리자 [삭제]: 확인 다이얼로그(`DeleteButton`, PRD 4.1 문구, 진행 중 두 버튼·[수정] 비활성, [취소]·Esc로 닫기), 확인 시 Task 005의 더미 `deletePost`/`deleteDevLog` 호출. 성공·이미 삭제됨은 토스트 후 이동(게시글 `/`, 개발 일기 `/dev-logs`), 실패는 토스트 후 상세에 머문다
  - 프로덕션에서는 더미 게이트로 닫혀 있다(해제: 상세 Task 018·019, 수정 모드 Task 021-U·022-U)
  - 구현 메모(2026-11-17):
    - 본문의 `#` 제목은 페이지 제목이 이미 `h1`이라 h1 모양의 `h2`로 낮춰 그린다. react-markdown이 넘기는 `node` prop은 DOM에 펼치지 않는다(펼치면 `node="[object Object]"` 속성이 생긴다)
    - 수정 모드의 폼은 `next/dynamic`이 아니라 서버 컴포넌트의 조건부 렌더로 분리한다. Next.js 문서상 서버 컴포넌트에서 `next/dynamic`으로 불러도 자동 코드 분할이 지원되지 않는다. Task 013에서 폼을 연결한 뒤 수정 모드가 아닐 때 폼 JS가 내려가지 않는지 확인한다
    - 비관리자의 `?edit=1`은 지금은 읽기 모드로 처리한다. `/login?next=` 리디렉션은 Task 016의 `requireAdmin`에서 연결한다
    - [취소]는 새 항목으로 이동(push)하므로 취소 직후 뒤로가기를 누르면 수정 모드로 돌아간다(PRD에 규정이 없는 경우)
    - `Pagination`은 `basePath` prop(기본값 `/`)을 받아 `/dev-logs`에서도 쓴다. `buildEditHref`(`src/lib/list-state.ts`)가 [수정] 링크를 만든다
    - 상세·목록 E2E(`e2e/post-detail.spec.ts`)는 개발 서버 전용이라 CI에서는 skip한다. `/posts/[없는 slug]`는 개발 모드 콘솔에 `Encountered a script tag while rendering React component` 오류가 한 번 찍히지만(원인 미확인, HTTP 404와 화면은 정상) 기존 404 경로에서는 나지 않았다. 상세 썸네일이 LCP라 개발 모드에서 `loading="eager"` 권고 경고가 나오므로 필요하면 `ThumbnailImage`에 priority 옵션을 둔다
  - 수락: 없는 slug/id는 404, [목록으로]가 이전 태그·페이지를 복원, [수정]을 누르면 같은 페이지가 읽기 전용에서 수정 모드로 바뀐다 ✅
  - 참조: PRD 4.1 목록 상태 유지·수정 모드·쓰기 버튼 동작 상세, 4.5

### Phase 4: UI 프론트 ③ 폼

- **Task 012: 로그인·프로필 수정 폼 UI** (F011, F021) ✅ - 완료
  - ✅ `/login`: 아이디(이메일 형식)·비밀번호·[로그인], 상태(idle/submitting/error), 회원가입·비밀번호 찾기 없음. 제출은 Zod 검증 후 더미 인증(항상 실패, 통일 문구 "아이디 또는 비밀번호가 올바르지 않습니다")을 호출하고, `next` 쿼리가 있으면 "관리자 로그인이 필요합니다" 안내를 보인다
  - ✅ `/profile/edit`: 표시 이름(1~30자), 프로필 이미지 선택·미리보기·제거(형식·5MB 선검증), [저장]/[취소](변경이 있으면 "저장하지 않고 나갈까요?" 확인, 새로고침·탭 닫기는 `beforeunload`), [저장]은 더미 `updateProfile` 호출 후 토스트와 메인 이동
  - 프로덕션에서는 더미 게이트로 닫혀 있다(해제: `/login` Task 016, `/profile/edit` Task 023)
  - 구현 메모(2026-11-17):
    - 공용 조각: `FormField`(오류 시 `aria-invalid`·`aria-describedby`)·`SubmitButton`(제출 중 비활성+스피너)·`useUnsavedChanges`(`src/lib/`, Task 013 폼도 재사용)·`useAvatarPicker`(미리보기 주소 해제 포함)
    - 이미지는 로컬 미리보기까지만 구현했다. 더미 `updateProfile`에는 기존 `avatarUrl`(제거 시 null)만 넘기며 실제 업로드는 Task 023에서 연결한다
    - 로그인의 실제 인증·성공 후 `next` 복귀·로그인 상태 리디렉션·헤더 [로그인] 숨김, 비관리자의 `/profile/edit` 리디렉션은 Task 016이다. `LoginForm`은 `authenticate` prop으로 인증 호출을 받아 교체한다
    - E2E(`e2e/login-profile.spec.ts`)는 개발 서버 전용이라 CI에서는 skip한다. 같은 폴더에서 `next dev`가 이미 떠 있으면 Playwright의 3100 webServer가 시작되지 못하므로 먼저 종료하거나 임시 설정으로 기존 서버를 대상으로 돌린다
  - 수락: 입력 오류가 필드에 표시된다 ✅
  - 참조: PRD 4.5 로그인·프로필 수정 페이지

- **Task 013: 작성·수정 폼 UI** (F004, F005, F007, F009, F010, F020) ✅ - 완료
  - ✅ 게시글·개발 일기 공통 폼: 썸네일 로컬 미리보기, 제목, 마크다운 입력·미리보기, 이탈 확인
  - ✅ TagPicker UI: 기존 태그 검색·선택, 새 태그 입력 후 [추가](글당 최대 10개)
  - ✅ 개발 일기 폼에 GitHub URL(선택, 형식 검증), 작성 페이지 2종과 상세의 수정 모드 2종(Task 011의 `?edit=1` 전환 자리)에 연결
  - ✅ [저장] 4모드(게시글 작성·수정, 개발 일기 게시·수정): 제목·본문이 비었거나 업로드·제출 중이면 비활성, 형식 오류는 제출 시 필드 오류로 표시
  - ✅ [취소] 이동(작성 → 메인, 수정 모드 → 읽기 모드 복귀: `edit` 제거·`tag`/`page` 유지)과 변경이 있을 때 이탈 확인(새로고침·탭 닫기 포함)
  - ✅ 수정 모드: 상세가 이미 불러온 값으로 폼 초기화(게시글은 썸네일·제목·slug·본문·태그, 개발 일기는 GitHub URL 추가, 수정 전용 조회 없음), slug 변경 시 기존 URL 무효 경고
  - ✅ [저장]은 Task 005의 더미 액션을 호출하고, 반환 형태에 따라 필드 오류·토스트를 표시한다
  - ✅ 수정 모드 레이아웃은 읽기 모드와 맞춘다: 컨테이너 폭(`max-w-3xl`)·여백·제목 위치를 읽기 뷰와 같게 해, 같은 페이지가 읽기에서 수정으로 바뀐 느낌이 나게 한다(Task 011의 `EditModePlaceholder`는 임시 화면이라 읽기 뷰와 모양이 달라 다른 페이지로 이동한 것처럼 보임)
  - 프로덕션에서는 더미 게이트로 닫혀 있다(해제: 작성 폼 Task 021-C·022-C, 수정 모드 021-U·022-U)
  - 구현 메모(2026-11-17):
    - 공용 조각: `LeaveDialog`를 `leave-dialog.tsx`로 분리해 프로필 폼과 공유하고, `useAvatarPicker`를 `useImagePicker`(`src/lib/use-image-picker.ts`)로 일반화했다. 형식·용량 선검증(`validateAvatarFile`·`AVATAR_*`)은 이름만 avatar이고 썸네일도 같은 규칙으로 쓴다. 필드 상태는 `useEditorFields`(`src/lib/use-editor-fields.ts`), 입력 묶음은 `EditorFields`, 틀(제목·[취소]/[저장]·이탈 확인)은 `EditorFormFrame`이 맡고 `PostForm`·`DevLogForm`이 조립한다
    - 수정 모드 틀은 읽기 뷰와 같은 `max-w-5xl` 안 `max-w-3xl`이고 제목 위치도 같다(E2E로 폭·x 좌표 일치 확인). `EditModePlaceholder`와 사용처가 없어진 `PlaceholderPage`는 삭제했다
    - 폼은 서버 컴포넌트의 조건부 렌더라 읽기 모드 응답에는 폼 클라이언트 참조가 실리지 않는다(구조상 그렇다는 판단이며 빌드 번들 크기는 측정하지 않았다). 태그 후보 `getTags()`는 작성·수정 모드에서만 조회한다
    - slug: 작성 모드에서만 제목에서 자동 제안(`suggestSlug`)하고 직접 고치면 멈춘다. 수정 모드는 기존 slug를 덮어쓰지 않으며 slug가 바뀌면 기존 URL 무효 경고를 보인다. 한글만 있는 제목은 제안이 비어 직접 입력해야 한다
    - 썸네일은 로컬 미리보기까지만이라 저장에는 기존 주소(제거 시 null)만 넘긴다. 새로 고른 파일의 업로드·정리는 Task 020~021에서 연결한다. [저장]의 "업로드 중 비활성"도 그때 붙인다
    - TagPicker는 shadcn에 combobox가 없어 직접 구현했다(`role=combobox`/`listbox`, ↑↓·Enter·Esc). [추가]는 같은 이름(대소문자 무시)이 있으면 비활성이고, 더미 `createTag`가 기존 태그를 돌려준 경우에만 토스트로 알리며 선택한다
    - 더미 `createPost`·`createDevLog`가 돌려주는 새 slug/id는 더미 데이터에 없어 저장 후 이동한 상세가 404일 수 있다(실데이터 교체 후 해소). 개발 일기 수정 후 이동은 읽기 모드 주소를 그대로 쓴다
    - E2E(`e2e/post-form.spec.ts`)는 개발 서버 전용이라 CI에서는 skip한다. 이미 `next dev`가 떠 있으면 임시 설정(`baseURL`만 바꾼 config)으로 기존 서버를 대상으로 돌린다
  - 수락: 4모드의 [저장]/[취소]가 PRD 4.1 쓰기 버튼 동작 상세대로 동작하고, 수정 모드가 기존 값이 채워진 채 열린다(저장은 아직 더미) ✅
  - 참조: PRD 4.1 수정 모드·쓰기 버튼 동작 상세, 4.4 폼 공통·TagPicker

### Phase 5: Supabase 연동 ① 기반·인증

- **Task 014: DB 마이그레이션** (PRD 2.4~2.8 순서) ✅ - 완료
  - ✅ `set_updated_at` search_path 고정 → `admin_allowlist` → `is_admin()` → `profiles`
  - ✅ `posts` 변경(`thumbnail_url`, `published` 기본값 true) → `tags`·`add_tag`·`post_tags` → `dev_logs`·`dev_log_tags`
  - ✅ 인덱스·check 제약(2.5): `dev_logs` 최신순 인덱스, `posts`·`dev_logs` 제목·본문 check, `posts` slug 형식·예약어(`new`) check
  - ✅ 조회용 DB 함수 `get_post_tag_counts`(공개 글 기준 태그별 개수, 방문자 실행 가능, 2.6.2)
  - ✅ RLS(SELECT 공개, 쓰기 관리자) → `thumbnails` 버킷·Storage 정책
  - ✅ `database.types.ts` 재생성, 보안 어드바이저 점검
  - 저장 함수 `save_post`·`save_dev_log`는 쓰기 Task(021·022)에서 만든다
  - 구현 메모(2026-11-17): 마이그레이션 8개(`supabase/migrations/20261117120742`~`121212`)를 한 번에 하나씩 적용했고 파일마다 되돌림 SQL을 주석으로 남겼다. 신규 테이블은 **생성과 같은 마이그레이션에서 RLS를 켜** 정책이 붙기 전에도 전면 거부 상태였다. PRD의 `btrim(본문)` check는 줄바꿈·탭만 있는 값을 통과시켜 보정 마이그레이션(`tighten_blank_text_checks`)으로 정규식(`\S`) 조건을 추가했다(PRD 2.5 SQL과 다름). `get_post_tag_counts()`는 `tag_id`·`tag_name`·`post_count`를 태그명 순으로 돌려주며 "전체 보기" 개수는 앱이 공개 글 수로 따로 조회한다
  - 구현 메모: 어드바이저에 남은 항목은 모두 의도된 것이다. `is_admin()`의 anon·authenticated 실행 허용(RLS 정책이 호출하므로 필요, 반환은 본인 여부 boolean뿐), `admin_allowlist`의 "정책 없음"(클라이언트 접근 차단이 목적), 데이터가 없어 생기는 미사용 인덱스 INFO다(사용 통계에 따라 건수가 달라진다)
  - 검증(2026-11-17): anon·비허용 로그인 계정·관리자(allowlist 시뮬레이션) × 전체 테이블의 읽기·CUD·`profiles` 본인 행·`add_tag`·제약 위반 13종을 롤백 트랜잭션으로 확인했고 모든 테이블이 0행이다. 비공개 글과 그 태그 매핑은 방문자에게 숨겨진다
  - **운영 DB 직접 적용 규칙**: 개발과 운영이 같은 Supabase 프로젝트이므로 마이그레이션은 한 번에 하나씩 적용하고, 적용 전에 되돌림 SQL을 기록하며, 파괴적 변경(컬럼·테이블 삭제)은 하지 않는다. 적용할 때마다 보안·성능 어드바이저를 확인한다
  - 테스트: 비로그인/비허용/관리자별 CUD 결과 확인(SQL), 제약 위반(빈 제목, 잘못된 slug, 예약어 `new`) 거부 확인
  - 참조: PRD 2.4~2.8, 2.6.1, 2.6.2

- **Task 015: 관리자 ID/PW 사전 등록** (수동, F012) ✅ - 완료
  - ✅ Supabase 대시보드 Authentication > Users > Add user로 **관리자 ID(이메일 형식)와 강한 비밀번호를 미리 등록**(이메일 확인 자동 처리, 비밀번호는 저장소·채팅에 남기지 않음)
  - 신규 가입 허용 끄기·다른 provider·익명 로그인 끄기는 사이트가 이미 공개돼 있어 **Task 003에서 먼저 수행**한다. 여기서는 적용 상태만 다시 확인한다(2026-11-17 대시보드 확인, 익명 사용자 0명)
  - ✅ 등록한 계정의 user id를 `admin_allowlist`에 시드(SQL Editor, 저장소 커밋 금지)
  - ✅ 테스트용 시드 글·태그 입력(운영 DB이고 Task 018에서 게이트를 열면 방문자에게 그대로 보이므로, 공개돼도 되는 내용으로 쓰거나 공개 전에 삭제한다)
  - 구현 메모(2026-11-17): 시드는 SQL Editor로 입력했고(저장소에 커밋하지 않음) 글 7개(6개/페이지라 2페이지 확인 가능)·태그 4개(개발 6·일상 2·Next.js 1·Supabase 1)다. 공개 전에 삭제할 때는 slug 7개와 태그 4개를 지우면 되고 `post_tags`는 cascade로 함께 지워진다. 어드바이저의 유출 비밀번호 보호(Leaked password protection) 경고는 이 Task 범위 밖이라 켤지 별도로 결정한다
  - 수락: 등록한 ID/PW 외에는 계정을 만들 수 없다(가입 허용 꺼짐 대시보드 확인, 사용자 1명 유지). 공개 키 `signUp` 호출 거부는 Task 016 테스트에서 직접 확인한다
  - 참조: PRD 2.7, 3.4

- **Task 016: 인증 연동** (F011, F012) ✅ - 완료
  - [x] 헤더 [로그인] → `/login`에서 ID/PW 입력, 로그인 서버 액션(`signInWithPassword` → `is_admin()` → 허용 목록 외 즉시 `signOut` → `profiles` 최초 생성)
  - [x] 통일 오류 문구("아이디 또는 비밀번호가 올바르지 않습니다"), 로그아웃, `next` 내부 경로 검증
  - [x] `requireAdmin` 가드(비관리자는 `/login?next=` 리디렉션): 작성·프로필 수정 페이지와 **상세의 수정 모드(`?edit=1`)에 공통 적용**, `next`에 `edit=1` 포함. `getViewer` 실구현, 더미 미리보기 전환 제거
  - [x] 게이트 해제: `/login`과 헤더 관리자 버튼(로그인·로그아웃)을 프로덕션에 연다(`getViewer` 실구현 이후)
  - [x] ~~로그인 폼 CAPTCHA~~ — **적용하지 않기로 결정(2026-11-17)**. 서버 액션 로그인은 Supabase에 서버 IP로 보여 속도 제한이 방문자별로 적용되지 않으므로, 반복 시도로 관리자 로그인이 일시적으로 막힐 수 있는 위험을 감수한다. 필요해지면 그때 Turnstile을 붙인다
  - 구현 메모(2026-11-17): 인증 코드는 `src/lib/auth/`(data 계층과 분리). 인증 E2E는 CI 제외(로컬 전용)이며 관리자 세션은 `e2e/helpers/admin-session.ts`가 ID/PW로 로그인해 쿠키를 주입한다(`.env.local`의 `E2E_ADMIN_EMAIL`·`E2E_ADMIN_PASSWORD`, 배포 환경에는 두지 않음). 허용 목록 밖 계정 불통과는 login 액션 단위 테스트로 검증한다(운영 DB에 임시 계정을 만들지 않음). 남은 확인: `.env.local`에 E2E 계정을 설정해 세션 주입 E2E 실행, 배포 후 로그인 수동 확인
  - 수락: **Task 015에서 등록한 ID/PW만 로그인 가능**, 그 외는 모두 불통과
  - 테스트: Playwright — 등록한 ID/PW 성공, 틀린 비밀번호 실패, 다른 ID 실패, 허용 목록 외 계정 불통과, 공개 키로 `signUp` 호출 차단, 비관리자 리디렉션(상세 `?edit=1` 직접 접근 후 로그인하면 같은 수정 모드로 복귀)
  - 참조: PRD 3.2, 3.3

- **Task 016B: 관리자 로그인 보안 강화** (F012, Task 016 후속)
  - 목적: 신뢰 IP는 즉시 로그인, 새 IP는 이메일 8자리 코드 승인 후 신뢰 IP로 저장, 한 IP에서 5회 연속 실패하면 수동 해제 전까지 차단한다. 승인된 세션만 `is_admin()`이 true가 되도록 DB에서 강제한다(공개 키로 Supabase에 직접 로그인해도 권한 없음).
  - [x] DB: `admin_trusted_ips`·`admin_login_challenges`·`admin_ip_attempts`·`admin_verified_sessions` 마이그레이션 4개(서비스 키 전용, RLS 켜고 정책 없음)
  - [x] 서버 유틸: service-role 클라이언트, IP 추출·정규화(IPv6 /64), 신뢰 IP, 인증 코드, 연속 실패·차단, 메일 어댑터(Resend)
  - [x] 로그인 흐름: 차단 확인 → 비밀번호 → 허용 목록 → 신뢰 IP면 즉시 로그인, 아니면 코드 입력 단계. 차단 시 관리자 이메일로 알림
  - [x] 배포·중간 확인(수동): Resend 키·서비스 키를 Vercel과 `.env.local`에 추가하고 재배포(2026-11-18 운영 로그인 정상, CI 통과 확인. 운영에서의 5회 실패 차단·알림 메일 시험은 본인 IP 차단 위험으로 하지 않고 단위·E2E 테스트로 검증)
  - [x] `is_admin()` DB 강제 전환(2026-11-18 적용: 비로그인·미승인·만료는 false, 승인 세션만 true. 로컬 시험에서 승인 전 세션이 관리자로 보여 코드 단계가 건너뛰어지는 현상이 나타나 배포 전에 앞당겨 적용했다)
  - [x] E2E·문서·운영 절차(차단 해제는 Supabase 대시보드에서 행 삭제) — 관리자 세션 E2E 실행 완료(2026-11-18: `auth.spec.ts` 11개 통과·1개 스킵. 새 IP 코드 단계 테스트는 `RESEND_API_KEY`가 있으면 실제 메일이 나가므로 건너뜀). 로컬은 관리자 계정을 공유하고 로그아웃이 모든 세션을 끊으므로 `workers: 1`로 순차 실행한다. 별도 확인 필요: `post-detail`·`post-form` E2E 8개 실패(방문자 `edit=1` 테스트는 Task 016 이후 낡음)
  - 구현 메모(2026-11-18): DB 테이블 4개·서버 유틸·로그인 흐름·`is_admin()` 전환까지 끝났고, 로컬에서 새 IP → 이메일 코드 → 신뢰 IP 저장 → 재로그인 시 코드 없이 로그인을 직접 확인했다(DB 기록으로도 확인). 운영 절차는 `docs/admin-auth-operations.md`, PRD 3.2·3.3·3.4 갱신. 남은 일이었던 ① Resend 키·서비스 키의 Vercel 추가·재배포와 프로덕션 로그인 확인 ② 관리자 세션 E2E 실행은 2026-11-18에 끝났다(아래 체크 항목 참고). 프로덕션의 5회 실패 차단·알림 메일 시험은 본인 IP 차단 위험으로 하지 않고 단위·E2E로 검증했다. **Vercel에 환경 변수를 넣기 전에 배포하면 `/login`이 열려 있는 프로덕션에서 로그인이 실패한다.** 신뢰 IP는 90일 미사용 시 만료하도록 제안해 구현했다.
  - 수락: 신뢰 IP는 코드 없이 로그인, 새 IP·바뀐 IP는 코드 필수, 5회 연속 실패 IP는 로그인 로직 없이 차단 안내, 승인되지 않은 세션은 쓰기 불가
  - 참조: PRD 3.2, 3.3, 계획서 `~/.claude/plans/roadmap-md-plan-task-partitioned-parrot.md`

### Phase 6: Supabase 연동 ② 읽기 (더미 → 실데이터)

- **Task 017: 헤더 실데이터** (F016, F017) ✅ - 완료(코드·테스트, 프로덕션 확인은 푸시 후)
  - [x] 프로필(메인 확장형 헤더만): `profiles` 값 표시, 값이 없으면 설정값·기본 이미지 폴백
  - 날씨 실데이터(서울 고정 Open-Meteo 조회, 30분 캐시, 3초 타임아웃, 실패 시 시간대만 반영하는 폴백)는 **Task 004에서 이식한 실제 API로 이미 구현**되므로 여기서 다시 만들지 않는다. 날씨 더미 → 실데이터 교체 작업과 테스트 오버라이드도 없다(PRD 가정 22).
  - [x] 프로필 연동 후에도 날씨 API가 느리거나 실패해 프로필·상단 바 렌더가 막히지 않는지 확인(날씨는 클라이언트가 따로 호출) — E2E에 502·연결 끊김·응답 지연 시나리오 추가
  - 구현 메모(2026-11-21): `getProfile`(`reads.ts`)이 `profiles`의 첫 행을 `Profile | null`로 돌려준다(행 없음·오류는 null, 예외 없음, React `cache`). `Header`는 프로덕션 분기(`isDevOnlyOpen`)를 없애고 확장형이면 항상 조회하며, `resolveHeaderProfile`은 아바타 주소가 `/`·`https://`가 아니면 기본 이미지로 대체한다. `/profile/edit`는 `null`이면 기본 이름·이미지 없음 상태로 폼을 연다. 더미 프로필(`dummy/profile.ts`)은 제거했다. 운영 DB의 `avatar_url`은 `null`이라 이미지는 기본 이미지로 보이며(업로드는 Task 023), CI에는 Supabase 환경이 없어 폴백 이름이 보이고 DB 이름도 같아 E2E로 구분되지 않는다. DB 값 매핑은 단위 테스트(모킹)로 검증한다
  - 수락: 서울 시각·날씨에 맞게 헤더가 바뀌고(Task 008), 프로필이 DB 값으로 표시되며, 날씨 API 실패 시에도 프로필과 헤더가 정상 표시된다. 프로덕션에서 확인한다
  - 참조: PRD 2.1.1, 4.4 헤더

- **Task 018: 메인·게시글 상세 실데이터** (F001, F002, F003) ✅ - 완료(코드·테스트, 프로덕션 확인은 푸시 후)
  - [x] 태그별 개수는 `get_post_tag_counts`로 집계(공개 글 기준), 태그 필터, 6개/페이지 쿼리(정렬·범위·전체 개수는 PRD 2.6.2)
  - [x] 게시글 상세 조회(수정 모드 초기값인 slug·썸네일·본문·태그 id를 함께 반환), sitemap에 글 URL 반영(`?edit=1` 변형은 제외)
  - [x] 카드 링크의 `tag`/`page` 전달과 상세 [목록으로] 복원을 실데이터로 확인
  - [x] 게이트 해제: `/` 본문과 `/posts/[slug]`를 프로덕션에 연다. 메인 하단 개발 일기 영역은 Task 019까지 숨긴다. 열기 전에 시드 데이터가 공개 가능한지 확인한다
  - 수락: 시드 데이터로 사이드바 개수·필터·페이지가 맞게 동작하고, 상세에서 목록으로 돌아가도 태그·페이지가 유지된다. 프로덕션에서 확인한다
  - 구현 메모(2026-11-21):
    - 읽기 함수는 `src/lib/data/reads-posts.ts`(`getPosts`·`getPost`·`getTags`·`getTagCounts`)로 분리했다. 모든 조회에 `published = true`를 명시하고(관리자 세션이면 RLS가 비공개 행도 허용하므로), 목록은 count를 먼저 센 뒤 `clampPage`로 보정한 범위만 조회한다(범위를 벗어난 offset은 PostgREST가 오류를 내므로 재조회 방식 대신 선 집계). 태그 필터는 대소문자 무시(`ilike`, `%`·`_`·`\` 이스케이프)이고, 카드에 글의 모든 태그가 보이도록 필터 조인을 별칭(`filter:post_tags!inner`)으로 분리했다. 조회 실패는 예외를 던져 오류 경계가 처리한다("없음"은 null·빈 결과)
    - 사이트맵은 `force-dynamic`(기본은 빌드 시점에 굳어 새 글이 반영되지 않는다)이고 쿠키 없는 익명 클라이언트로 글 slug를 조회한다. 조회 실패(환경 변수 없음 포함) 시 `/`만 돌려준다
    - 프로덕션 누수 차단: 글 상세의 `?edit=1`은 `generateMetadata`·페이지 모두 `assertDevOnly()`로 404, 관리자 [수정]·[삭제]는 `isDevOnlyOpen()`일 때만 보인다(더미 `updatePost`·`deletePost`가 실제 글에 닿지 않게 함. Task 021에서 해제). `MainPlaceholder`는 제거했다
    - `?tag=next.js`처럼 대소문자가 다른 쿼리는 글은 찾지만 사이드바 강조가 빠지던 문제를 대소문자 무시 비교로 고쳤다
    - 검증: 단위 640개 통과, 프로덕션 빌드에서 `/`(카드 6개·개발 일기 없음)·상세 200, 없는 slug·`?edit=1`·`/dev-logs` 404, 관리자 세션에서도 [수정]/[삭제] 없음을 확인했다. 읽기 E2E는 Supabase 환경 변수가 없는 CI에서 실행할 수 없어 로컬 전용(CI skip)으로 두고, CI에는 DB와 무관한 smoke만 남겼다(환경 변수 없이 프로덕션 빌드한 smoke 19개 통과)
    - 낡은 E2E 6개 삭제(2026-11-21): Task 018과 무관하게 실패하던 `post-form.spec.ts` 게시글 작성 4개·개발 일기 게시 1개(`beforeEach` 로그인 누락)와 `post-detail.spec.ts` 개발 일기 [수정] 1개(폼 [취소]는 링크가 아니라 버튼)를 제거했다. 게시글 [삭제] 확인 테스트는 더미 `deletePost`가 실제 글 id를 몰라 제거했고 Task 021-D에서 실연동 후 검증한다. 작성 폼·개발 일기 게시 폼의 E2E는 Task 021-C·022-C에서 실연동과 함께 새로 작성한다
  - 참조: PRD 2.6.2, 4.1 목록 상태 유지, 4.4, 4.5

- **Task 019: 개발 일기 읽기 실데이터** (F006, F018, F019, F020, 018과 병렬 가능) ✅ - 완료(프로덕션 확인 완료)
  - [x] 메인 하단 최신 4개 카드, 목록·상세 조회(최신순 정렬은 `dev_logs` 인덱스 사용, 상세는 수정 모드 초기값인 GitHub URL·태그 id 포함)
  - [x] 태그 칩 표시(필터 없음), GitHub 링크 표시
  - [x] 개발 일기 상세 [목록으로]가 목록 `page`를 복원
  - [x] 게이트 해제: `/dev-logs`, `/dev-logs/[id]`와 메인 하단 개발 일기 영역을 프로덕션에 연다
  - 수락: 4개 미만이면 있는 만큼만 보인다. 프로덕션에서 확인한다
  - 구현 메모(2026-11-21):
    - 읽기 함수는 `src/lib/data/reads-dev-logs.ts`(`getDevLogs`·`getDevLog`)로 분리했다. `dev_logs`에는 `published`가 없어 필터 없이 count를 먼저 센 뒤 `clampPage`로 보정한 범위만 조회한다(`created_at`·`id` 내림차순). `getDevLog`는 React `cache`이고, uuid 형식이 아닌 id는 DB를 부르지 않고 null을 돌려준다(Postgres 22P02가 500이 되지 않고 404가 되도록). 조회 실패는 예외를 던진다. 더미 읽기 함수는 제거했고 `dummy/devLogs.ts`는 더미 쓰기 액션이 쓰므로 Task 022까지 둔다
    - 사이트맵에 `/dev-logs`와 `/dev-logs/[id]`(`getSitemapDevLogs`)를 추가했다. 글·개발 일기 조회는 따로 실패를 처리해 한쪽이 실패해도 다른 쪽은 나온다
    - 프로덕션 누수 차단: 상세 `?edit=1`은 `generateMetadata`·페이지 모두 `assertDevOnly()`로 404, 관리자 [수정]·[삭제]와 목록·메인의 [게시]는 `isDevOnlyOpen()`일 때만 보인다(더미 액션이 실제 글에 닿거나 404 링크가 생기지 않게 함. Task 022에서 해제). `/dev-logs/new`는 `assertDevOnly()` 유지
    - 시드(2026-11-21): 운영 DB에 공개 가능한 샘플 개발 일기 5개(태그 0~3개, GitHub URL 있음 2·없음 3, 자리표시자 `https://github.com/example/profile-blog`)를 입력했다. 메인에 4개, `/dev-logs?page=2`에 1개가 나온다. 개발 일기 E2E는 이 5개를 전제로 하므로 Task 022에서 샘플을 지우거나 [e2e] 글을 추가하면 숫자를 맞춘다
    - 검증: 단위 651개 통과, `npm run check`·`format:check` 통과, 프로덕션 빌드에서 `/`·`/dev-logs`(`?page=2`·`?page=99`)·상세 200, 없는 uuid·비uuid·`?edit=1`·`/dev-logs/new` 404, 관리자 세션에서도 [게시]/[수정]/[삭제] 없음(`e2e/dev-log-prod-gate.spec.ts`, `E2E_PROD_BUILD=1`일 때만 실행)을 확인했다. 개발 서버 E2E 35개 통과, CI 방식(Supabase 환경 변수 없음) 30개 통과·55개 skip. 읽기 E2E는 Supabase 환경이 필요해 로컬 전용이다
    - 프로덕션 확인(2026-11-21, 푸시·Vercel 배포 `1174573` 후 www.profile0919.site 읽기 요청): `/`·`/dev-logs`(`?page=2`·`?page=99`)·상세(`?page=2` 포함) 200, 없는 uuid·비uuid·`?edit=1`·`/dev-logs/new` 404, 메인에 카드 4개·`/dev-logs?page=2`에 1개, 상세의 태그 3개·GitHub 링크·[목록으로]의 page 복원, 사이트맵의 `/dev-logs`와 상세 5개를 확인했다. 방문자 HTML에 `/dev-logs/new` 링크는 없다. 관리자 로그인 상태의 [게시]/[수정]/[삭제] 비노출은 프로덕션 빌드 E2E(`dev-log-prod-gate`)로 확인했고 실제 사이트에서는 확인하지 않았다
    - E2E 정리: 더미 id(`devlog-01`)를 쓰던 테스트는 `e2e/helpers/dev-log.ts`의 `firstDevLogPath`로 실데이터 id를 찾게 바꿨다. 더미 `deleteDevLog`가 실제 id를 몰라 실패하는 개발 일기 삭제 테스트는 제거했고 Task 022-D에서 실연동 후 검증한다. 사이트맵 smoke는 닫힌 경로 판정을 `<loc>` 끝 일치로 좁혀 `/posts/<slug>` 포함 시 오탐이 나지 않게 했다
  - 참조: PRD 2.6.2, 4.4 DevLogSection

### Phase 7: Supabase 연동 ③ 쓰기 (C → R → U → D)

읽기 실연동은 Phase 6에서 시드 데이터로 먼저 끝냈다. 쓰기는 엔티티별로 **C(생성) → R(생성물 노출 검증) → U(수정) → D(삭제)** 순서로 진행하고, 한 단계의 수락 기준을 통과한 뒤 다음 단계로 넘어간다. 게시글(Task 021)을 끝낸 뒤 같은 순서로 개발 일기(Task 022)를 진행하고, 마지막에 프로필(Task 023)을 한다. `save_post`·`save_dev_log`는 신규·수정 겸용이라 C 단계에서 함수를 만들고 U 단계에서 수정 경로를 검증한다.

**테스트 데이터 규칙**: 개발과 운영이 같은 Supabase 프로젝트면 Playwright 시나리오가 운영 DB에 글·태그를 만들고 지운다. 테스트로 만든 데이터는 제목·태그 이름에 `[e2e]` 접두어를 붙이고, 시나리오 끝에서 반드시 정리한다(정리 실패 시 남은 항목을 수동 삭제). 프로젝트를 분리하면 이 규칙은 필요 없다(착수 전 결정 항목).

- **Task 020: 이미지 직접 업로드·태그 (쓰기 공통 기반, C의 선행)** (F009, F010) ✅ - 완료(코드·테스트, 2026-11-22)
  - [x] 브라우저 → Storage 직접 업로드(5MB, PNG/JPG/GIF/WEBP), 경로 `posts/`, `dev-logs/`, `profile/`
  - [x] `createTag` 실연동: TagPicker [추가]가 `add_tag`를 호출(대소문자 무시 중복은 기존 태그 반환 + 선택 + 토스트)
  - [x] 업로드 실패 시 저장 중단, 이미지 정리는 모드별로 구분
    - 작성: 저장 실패 시 방금 올린 객체 삭제
    - 수정: **저장 성공 후** 이전 객체 삭제(이 버킷 경로일 때만), 저장 실패 시 새 객체만 삭제
  - 수락: 서버 액션에는 파일 본문을 보내지 않는다
  - 참조: PRD 2.8, 4.1 쓰기 버튼 동작 상세, 4.4
  - 구현 메모(2026-11-22):
    - DB 마이그레이션은 없다(버킷·관리자 Storage 정책·`add_tag`가 Task 014에서 이미 적용돼 있다). 모듈은 `src/lib/storage/`: `paths.ts`(경로 생성·공개 URL↔객체 경로·`isBucketImageUrl`, 서버·클라이언트 공용), `upload.ts`(`uploadImage`·`deleteImages`, 예외 대신 결과 객체·로그), `save-with-image.ts`(`saveWithImage`: 업로드 → 저장 → 모드별 정리). 폼 공용 헬퍼는 `src/lib/save-form-with-thumbnail.ts`
    - 업로드 시점은 이미지를 고를 때가 아니라 **[저장] 시점**이다(고르자마자 올리면 취소 시 고아 객체가 남는다). `use-image-picker`가 File을 보관하고, 서버 액션에는 이미지 주소 문자열만 넘긴다. 업로드 중에는 [저장]이 비활성이다
    - 저장 호출이 **예외**를 던지면(네트워크 단절 등) 저장 성공 여부를 알 수 없으므로 새 객체를 지우지 않는다(이미 저장됐다면 이미지가 깨지기 때문. 고아 파일은 허용 — PRD 가정 24)
    - 021·022의 서버 액션은 이미지 URL 검증(`thumbnailUrlSchema`가 미뤄 둔 "이 버킷 경로인지")에 `objectPathFromPublicUrl`·`isBucketImageUrl`(허용 폴더 지정 가능)을 재사용한다. 인코딩된 슬래시(`%2F`)가 다른 객체를 가리키는 경로로 둔갑하지 않게 세그먼트별로 디코딩한다
    - `createTag`: 관리자 재검증(`getViewer`) → `tagNameSchema` → 사용자 세션의 서버 클라이언트로 `add_tag`. 권한 없음 `forbidden`, 검증 실패 `validation`(`fieldErrors.name`), 그 외·빈 행 `unknown`. TagPicker는 화면 목록에 없는 기존 태그를 서버가 돌려줘도(대소문자만 다른 표기) 토스트로 알린다. 같은 표기의 오래된 목록 중복은 토스트 없이 선택만 된다
    - 검증: 단위 714개 통과(이 중 `src/lib/storage/` 33개), `tsc`·`eslint`·`prettier` 통과. 로컬 E2E `e2e/image-upload.spec.ts` 5개(운영 Supabase 사용, `[e2e]` 접두어·종료 시 서비스 키로 정리, 정리 후 `[e2e]` 태그 0·Storage 객체 0·시드 글 7·태그 4 유지 확인): 업로드 후 객체 생성과 서버 액션 본문에 파일 표식 없음, 저장 실패 시 Storage DELETE로 새 객체 삭제, 업로드 실패(네트워크 차단) 시 서버 액션 미호출·입력 유지, 새 태그 등록·선택, 대소문자만 다른 중복 태그의 기존 태그 선택·토스트
    - 확인 항목 결과: ① Storage 삭제 권한은 관리자 세션의 브라우저에서 실제 삭제로 동작함을 E2E로 확인했다 ② Vercel 요청 본문 한도는 파일이 서버 액션을 거치지 않으므로 영향이 없다(서버 액션 본문에 파일 표식이 없음을 확인)
    - 이번 범위에서 검증하지 못한 것: **수정 모드의 "저장 성공 후 이전 객체 삭제"는 단위·컴포넌트 테스트로만** 확인했다(수정 저장이 더미라 실제 글로 E2E를 만들 수 없다). 실연동은 Task 021-U·022-U에서 E2E로 검증한다. 프로필 폼에는 업로드를 연결하지 않았고 Task 023에서 `saveWithImage`를 재사용한다
    - 전체 E2E 회귀(2026-11-22, 개발 서버): 90개 중 79개 통과·8개 skip·3개 실패. 실패 3개는 Task 020과 무관한 **낡은 가정**이다. `auth.spec.ts`의 `?edit=1` 리디렉션 2개는 더미 slug `hello-blog`를 쓰는데 실데이터(Task 018) 이후 그 글이 없어 로그인으로 가지 않고, `login-profile.spec.ts`의 "현재 프로필 값으로 채워져 열린다"는 더미 표시 이름 "관리자"를 기대하지만 실제 프로필은 `profile0919`다(Task 017). 실데이터 slug·프로필 값을 쓰도록 고치는 것은 별도 정비로 남긴다
    - 결정: 삭제 후 Storage 고아 파일 정리 도구는 **불필요**(PRD 가정 24 기본안)로 확정한다

- **Task 021: 게시글 작성·수정·삭제** (F004, F005) ✅ - 완료(2026-11-23) — 21-C → 21-R → 21-U → 21-D 순서
  - **21-C 생성** ✅ - 완료(2026-11-23)
    - [x] `save_post` DB 함수(신규·수정 겸용, 글 + 태그 매핑 한 트랜잭션): 이 단계에서는 신규 경로를 구현·검증한다
    - [x] `createPost` 실구현(Task 005 더미 교체): 공통 실행 순서(관리자 재검증 → Zod → 이미지 URL 경로 검증 → DB → 후처리), 통일 반환 형태, 오류 분류(권한·검증·slug 중복·일반)
    - [x] 헤더 [작성] → `/posts/new` 연결(`requireAdmin` 가드), [저장] 후 게시글 상세로 이동, `revalidatePath("/")`
    - [x] 게이트 해제: `/posts/new`를 프로덕션에 연다(`requireAdmin` 가드 이후)
    - 수락: 관리자가 쓴 글이 즉시 공개되고 상세로 이동하며, 비관리자의 직접 호출은 거부된다
    - 구현 메모(2026-11-23):
      - 마이그레이션 `20261122152933_create_save_post.sql`(되돌림 SQL 주석 포함, 보안 어드바이저에 새 경고 없음): `save_post(p_id, p_slug, p_title, p_content, p_thumbnail_url, p_tag_ids)`, security invoker, `authenticated`만 실행 가능(anon 거부 확인). 태그 id 중복 제거·11개 이상은 `22023`, 수정 대상 없음은 `P0002`, slug 중복 `23505`, 없는 태그 id `23503`(글까지 롤백). 수정 분기는 함수에 이미 있고 검증은 21-U에서 한다
      - `createPost`(`src/lib/data/actions.ts`): `getViewer` → `postFormSchema` → 썸네일이 이 버킷 `posts/` 경로인지(`isBucketImageUrl`) → 사용자 세션 클라이언트로 `save_post` → 성공 시 `revalidatePath("/")`·`/posts/{slug}`. `23505`는 slug 필드 `conflict`, 그 외·예외는 `unknown`. 생성 타입이 nullable 인자를 표현하지 못해 `p_id`·`p_thumbnail_url`의 null은 타입 단언으로 넘긴다
      - 폼(`PostForm`)·헤더 [작성]·`requireAdmin`은 이미 연결돼 있어 코드 변경이 없고, `posts/new/page.tsx`에서 `assertDevOnly()`만 제거했다. `updatePost`·`deletePost`와 상세 `?edit=1`·[수정]·[삭제] 게이트는 그대로다(21-U·21-D)
      - 검증: 단위 `createPost` 7개(권한·검증·버킷 밖 URL·성공 호출 인자와 재검증·23505·그 외 오류), 로컬 E2E `post-create.spec.ts` 4개(작성 후 DB 즉시 공개·태그 매핑·상세 이동, slug 중복 필드 오류, [취소] 이탈 확인, 비관리자 로그인 리디렉션)와 `image-upload.spec.ts` 5개(실데이터 기준으로 보정) 통과, 정리 후 글 7·태그 4 유지. 프로덕션 빌드에서 `/posts/new`는 로그인 리디렉션(307), `/posts/hello-world?edit=1`·`/dev-logs/new`·`/profile/edit`는 404
  - **21-R 생성물 읽기 검증** ✅ - 완료(2026-11-23)
    - [x] 작성한 글이 메인 목록(최신순)·사이드바(새 태그와 개수)·태그 필터·상세·sitemap에 나타나고, 상세 [목록으로]가 태그·페이지를 복원한다
    - 수락: Phase 6 읽기 화면이 실제 작성 데이터로 동작한다
    - 구현 메모(2026-11-23):
      - 신규 로컬 E2E `e2e/post-create-read.spec.ts`(운영 Supabase 사용, CI 스킵, `[e2e]` 접두어·시작·종료 시 서비스 키로 정리): 실제 작성 폼으로 글 + 새 태그를 저장한 뒤 상세 h1·본문·태그 칩, 메인 첫 카드가 새 글(6개/페이지 유지), 사이드바 "전체 보기" +1과 새 태그 개수 1(글에 연결하지 않은 태그는 미노출), 태그 필터 결과 1개(대소문자 변형 포함), 필터에서 상세로 갔다 온 [목록으로]의 tag 복원, `/sitemap.xml`의 `/posts/<slug>`, 글이 늘어난 뒤 `?page=2` 복원을 검증했다
      - **읽기 코드 결함은 발견되지 않아** 읽기 계층 코드는 수정하지 않았다
      - 정리: 실행 후 운영 DB는 글 7·태그 4·`[e2e]` 0개로 유지됨을 SQL로 확인했다. 기존 읽기 E2E(`main-page`·`post-detail`·`smoke`)와 `post-create`·`image-upload`를 이어서 실행해 54개 통과(6개는 프로덕션 빌드 전용이라 skip)
      - 보정: `smoke.spec.ts`의 "더미 게이트(프로덕션 빌드 전용)" 목록에 `/posts/new`가 404로 남아 있었다(21-C에서 개방했는데 로컬에서는 skip이라 가려짐). CI에서 실패할 항목이라 목록에서 제거했고, `/posts/new`의 비관리자 로그인 리디렉션은 `post-create.spec.ts`가 CI에서도 검증한다
      - 검증하지 않은 것: 방문자 쪽 캐시(`revalidatePath`) 효과는 개발 서버 기준이라 프로덕션 CDN 캐시 동작은 푸시 후 확인한다
  - **21-U 수정** ✅ - 완료(2026-11-23)
    - [x] 상세 [수정] → 같은 URL `?edit=1` 수정 모드 전환을 실데이터로 연결: 서버 가드(`requireAdmin`), 상세가 이미 조회한 값으로 폼 초기화(수정 전용 조회 없음), 없는 slug는 404
    - [x] `updatePost` 실구현: `save_post` 수정 경로, 수정 대상이 이미 없으면 "대상 없음" 안내 후 메인 이동
    - [x] 이미지 교체(저장 성공 후 이전 객체 삭제), slug 변경 시 이전 경로 포함 재검증, [저장] 후 읽기 모드 복귀(새 slug URL), [취소]는 읽기 모드 복귀
    - [x] 게이트 해제: 게시글 `?edit=1` 수정 모드를 프로덕션에 연다
    - 수락: [수정]으로 같은 페이지가 읽기 전용에서 수정 모드로 바뀌고, 저장하면 읽기 모드에 반영된다
    - 구현 메모(2026-11-23):
      - DB 마이그레이션은 없다. `save_post`의 수정 분기를 롤백되는 SQL로 처음 검증했다(제목·본문·slug·썸네일 변경, 태그 매핑 교체, 다른 글 slug 충돌 `23505`, 없는 id `P0002`, `authenticated`이지만 관리자가 아닌 역할의 호출은 0행 갱신으로 `P0002`이고 데이터 불변). `updated_at` 갱신은 단일 트랜잭션에서는 판별되지 않아 E2E의 수정일 표시로 확인했다
      - `updatePost`(`src/lib/data/actions.ts`): `getViewer` → id uuid 형식(아니면 DB 없이 `notFound`) → 수정 전 글의 slug·썸네일 조회(없으면 `notFound`) → `postFormSchema` + 썸네일 검증 → `save_post`(기존 id) → `revalidatePath`(`/`·새 slug·**slug가 바뀌면 이전 slug 상세도**). `createPost`와 RPC 호출·오류 분류(`23505` conflict, `P0002` notFound, 그 외 unknown)를 `callSavePost` 헬퍼로 공유해 생성 타입의 null 단언을 한 곳에 모았다. 미사용이 된 더미 `isSlugTaken`은 제거했다(`dummyPosts`는 `deletePost`가 계속 쓴다)
      - **썸네일 허용 규칙**: 폼은 기존 썸네일을 그대로 다시 보내므로 `posts/` 버킷 경로만 허용하면 버킷 밖 기존 값(외부 URL·사이트 내부 경로)이 있는 글의 수정이 막힌다. 그래서 "`posts/` 경로이거나 수정 전 값과 같을 때만" 허용한다. 현재 시드 글은 모두 썸네일이 null이라 이 규칙은 단위 테스트로만 검증했다
      - **[삭제] 분리**: `AdminActions`·`PostDetail`에 `showDelete`(기본 true)를 추가했다. 게시글 상세는 `isAdmin={viewer.isAdmin}`(수정은 프로덕션에도 노출)와 `showDelete={isDevOnlyOpen()}`(삭제는 21-D 전까지 개발 환경에서만)로 넘기고, 개발 일기 상세는 기존 게이트를 그대로 둔다. 상세 `?edit=1`의 `assertDevOnly()` 2곳(`generateMetadata`·페이지)은 제거했고 `requireAdmin`·없는 slug 404·noindex는 유지했다. `PostForm`의 수정 모드·notFound 처리·읽기 모드 복귀는 이미 구현돼 있어 코드 변경 없이 주석만 정리했다
      - 검증: 단위 `updatePost` 11개·`AdminActions` 2개·`PostDetail` `showDelete` 1개를 포함해 730개 통과. 신규 로컬 E2E `e2e/post-edit.spec.ts` 10개(서비스 키로 만든 `[e2e]` 글 대상, 정리 포함): 수정 모드 전환과 기존값, 저장 후 읽기 모드 반영(제목·본문·태그·수정일·사이드바 새 태그), slug 변경 후 이전 URL 404, slug 중복 필드 오류, **이미지 교체·제거 시 저장 성공 뒤 이전 객체 삭제(Task 020이 미뤄 둔 실데이터 검증)**, 폼을 연 사이 글 삭제 시 "글을 찾을 수 없습니다" + 메인 이동, 변경 후 [취소], 방문자 `?edit=1` 로그인 리디렉션과 없는 slug 404. 프로덕션 빌드 서버(`E2E_PRODUCTION_BUILD=1`)에서 관리자에게 [수정]만 보이고 [삭제]는 없음을 확인했고, 비관리자 `?edit=1`은 307 로그인, `/dev-logs/new`·`/profile/edit`·개발 일기 `?edit=1`은 404다
      - 보정: `auth.spec.ts`의 낡은 더미 slug(`hello-blog`)를 `hello-world`로 고쳐 기존에 실패하던 `?edit=1` 리디렉션 2개가 통과한다. `smoke.spec.ts`의 프로덕션 게이트 목록에서 `/posts/hello-world?edit=1`을 제거했다(개방됐고 CI에는 Supabase 환경이 없어 비관리자 리디렉션은 로컬 E2E가 담당한다)
      - 전체 E2E(개발 서버): 105개 중 96개 통과·8개 skip·1개 실패. 실패는 `login-profile.spec.ts`가 더미 표시 이름 "관리자"를 기대하는 기존 낡은 가정(Task 023에서 프로필과 함께 정비)이다. 정리 후 운영 DB는 글 7·태그 4·`[e2e]` 0·Storage 객체 0이다
      - 검증하지 않은 것: 프로덕션 CDN 캐시에서 `revalidatePath`가 이전·새 slug 경로에 반영되는지는 푸시 후 확인한다
  - **21-D 삭제** ✅ - 완료(2026-11-23)
    - [x] `deletePost`: 썸네일 URL 조회 → DB 삭제 → Storage 삭제(실패는 로그만, DB 삭제 성공 기준), 확인 다이얼로그(Task 011) 실연결
    - [x] 성공 시 토스트 "글이 삭제되었습니다"와 메인으로 이동, 이미 삭제된 글은 안내 후 메인 이동, `revalidatePath("/")`와 해당 상세 경로 재검증
    - 수락: 삭제한 글이 목록에서 사라지고 상세 URL은 404다
    - 구현 메모(2026-11-23):
      - DB 마이그레이션은 없다. 롤백되는 SQL로 글 삭제 시 `post_tags` cascade, `authenticated`이지만 관리자가 아닌 역할의 삭제는 0행(글 유지), 없는 id 삭제 0행을 확인했고 `posts_delete_admin`·`thumbnails_delete_admin` 정책이 있음을 읽어 확인했다
      - `deletePost`(`src/lib/data/actions.ts`): `getViewer` → id uuid 형식(아니면 DB 없이 `notFound`) → 삭제 전 slug·썸네일 조회(`readPostBefore` 재사용, 없으면 `notFound` "이미 삭제된 글입니다.") → `delete().eq(id).select(id)`(**0행이면 동시 삭제로 보고 `notFound`** — 지울 행이 없어도 오류가 나지 않기 때문) → `revalidatePath("/")`와 해당 slug 상세 → `removeBucketImage`. 오류·예외는 `unknown`이고 화면은 `DeleteButton`의 실패 토스트가 맡는다. 더미 `dummyPosts` 의존은 제거했다
      - Storage 정리는 신규 서버 헬퍼 `src/lib/storage/remove-server.ts`(`removeBucketImage(url, folder)`)로 분리했다. 사용자(관리자) 세션의 서버 클라이언트로 지우므로 서비스 키가 필요 없고, **이 버킷의 지정 폴더 주소일 때만** 지우며(외부 URL·사이트 내부 경로·다른 폴더·하위 폴더는 건드리지 않음) 실패·삭제 대상 없음·예외는 로그만 남긴다. 22-D가 `dev-logs` 폴더로 재사용한다
      - UI: `DeleteButton`은 확인 다이얼로그·진행 중 비활성·성공 토스트와 이동·이미 삭제됨 안내·실패 토스트를 이미 갖고 있어 코드 변경이 없고, 상세 `page.tsx`에서 21-U에서 둔 `showDelete={isDevOnlyOpen()}` 제한만 제거해 [삭제]를 프로덕션에 열었다(`showDelete` prop 자체는 개발 일기 22-U에서 다시 쓰므로 유지). 개발 일기 상세 게이트와 `deleteDevLog`는 그대로다
      - **시드 글 보호**: 실제 `deletePost`가 연결되면서 기존 `post-detail.spec.ts`의 삭제 다이얼로그 테스트(시드 `hello-world` 대상)가 테스트 버그 하나로 운영 시드 글을 지울 수 있게 됐다. 대상을 서비스 키로 만든 `[e2e]` 글로 교체했고, 시드·정리 도구를 `e2e/helpers/post-seed.ts`로 추출해(수정 E2E도 사용) 삭제 E2E는 매 테스트 앞뒤로 시드 글 7개가 모두 남아 있는지 확인하고 하나라도 없으면 즉시 중단한다
      - 검증: 단위 `deletePost` 7개·`removeBucketImage` 3개를 포함해 739개 통과. 신규 로컬 E2E `e2e/post-delete.spec.ts` 5개: 삭제 확인 후 메인 목록(전체 보기 −1)·사이드바 태그·상세 404·sitemap·DB 행과 `post_tags`·Storage 객체가 모두 사라짐, 폼을 열어 둔 사이 이미 지워진 글의 "이미 삭제된 글입니다." 안내와 메인 이동, [취소]·Esc는 글도 이미지도 유지, 썸네일 없는 글과 버킷 밖 썸네일 글은 삭제만 되고 다른 객체는 그대로. 프로덕션 빌드 서버에서 관리자에게 [수정]·[삭제]가 보이고 `/dev-logs/new`·`/profile/edit`는 404이며, **프로덕션 서버에서 `[e2e]` 글을 실제로 삭제해 서버 액션과 Storage 정리가 동작함을 확인했다**
      - 전체 E2E(개발 서버): 110개 중 101개 통과·8개 skip·1개 실패. 실패는 `login-profile.spec.ts`가 더미 표시 이름 "관리자"를 기대하는 기존 낡은 가정(Task 023에서 프로필과 함께 정비)이다. 정리 후 운영 DB는 시드 글 7(slug 7개 모두 유지)·태그 4·`[e2e]` 0·Storage 객체 0·고아 `post_tags` 0이다
      - 검증하지 않은 것: DB 오류로 삭제가 실패하는 경로는 E2E로 재현하기 어려워 단위·컴포넌트 테스트로만 확인했다. 프로덕션 CDN 캐시에서 목록·상세 재검증 효과는 푸시 후 확인한다
      - **후속 보정(2026-11-23, 직접 테스트 중 발견)**: 없는 글·삭제된 글의 상세 주소를 열면 404 화면에 헤더(와 `<main id="main-content">`)가 **2개** 나왔다. 루트 `not-found.tsx`가 자체 헤더를 그리는데, `(site)` 그룹 안에서 `notFound()`가 호출되면 같은 404가 이미 헤더를 그리는 `(site)` 레이아웃 안에 렌더링되기 때문이다(Task 018 이후 `(site)` 전체 404 — 없는 글·개발 일기 id·프로덕션에서 닫힌 경로 — 에 해당, 일치하지 않는 URL은 영향 없음). 404 본문을 `components/not-found-content.tsx`로 분리하고 `(site)/not-found.tsx`(본문만)를 추가했다. 새 `smoke`·`post-detail`·`post-delete` 단언(헤더·main 1개, 압축형)은 수정 없이는 `Expected 1 / Received 2`로 실패함을 확인했고, 개발 서버와 프로덕션 빌드의 5개 경로(없는 글·없는 개발 일기 id·`/dev-logs/new`·`/profile/edit`·없는 경로) 모두 HTTP 404·헤더 1·main 1이며 관리자 헤더의 [작성]도 1개다. `error.tsx`는 에러 경계가 그룹 레이아웃 바깥이라 영향이 없을 것으로 보지만 오류를 일으켜 확인하지는 않았다
  - 테스트: Playwright — 작성(21-C) → 목록·사이드바·필터 노출(21-R) → 수정 모드 전환·저장·반영(21-U) → 삭제 후 404(21-D) 순서의 시나리오, [취소] 이탈 확인, [목록으로] 복원, slug 중복 필드 오류, 비관리자 `?edit=1` 접근 리디렉션과 직접 호출 거부
  - 참조: PRD 2.6, 2.6.1, 4.1 수정 모드·쓰기 버튼 동작 상세, 4.4 서버 액션, 4.5

- **Task 022: 개발 일기 작성·수정·삭제** (F007, F019, F020) — 22-C ✅ → 22-R ✅ → 22-U ✅ → 22-D ✅ 순서
  - **22-C 생성** ✅ - 완료(2026-11-30)
    - [x] `save_dev_log` DB 함수(신규·수정 겸용, 한 트랜잭션): 신규 경로 구현·검증, GitHub URL 검증, 태그 연결
    - [x] `createDevLog` 실구현(Task 021과 같은 순서·반환 형태·오류 분류), [게시] → `/dev-logs/new` 연결(`requireAdmin` 가드), 저장 후 개발 일기 상세로 이동
    - [x] 후처리: `/`, `/dev-logs` 재검증
    - [x] 게이트 해제: `/dev-logs/new`를 프로덕션에 연다(`requireAdmin` 가드 이후)
    - 수락: 관리자가 게시한 개발 일기가 즉시 공개되고 상세로 이동한다
    - 구현 메모(2026-11-30):
      - 마이그레이션 `20261130100854_create_save_dev_log.sql`(되돌림 SQL 주석 포함, 보안·성능 어드바이저에 새 경고 없음): `save_dev_log(p_id, p_title, p_content, p_thumbnail_url, p_github_url, p_tag_ids)`, security invoker, `authenticated`만 실행 가능(anon·public 거부 확인). `save_post`와 같은 구조로 태그 id 중복 제거·11개 이상은 `22023`, 수정 대상 없음은 `P0002`, GitHub URL check 위반 `23514`, 없는 태그 id `23503`(일기까지 롤백). 수정 분기는 함수에 이미 있고 검증은 22-U에서 한다. 롤백되는 SQL로 신규 경로·오류 코드 6종·비관리자 `authenticated`의 insert 거부(`42501`)를 확인했고 시드 개발 일기 5개는 불변이다
      - `createDevLog`(`src/lib/data/actions.ts`): `getViewer` → `devLogFormSchema` + 썸네일이 이 버킷 `dev-logs/` 경로인지(`isBucketImageUrl`) → 사용자 세션 클라이언트로 `save_dev_log` → 성공 시 `revalidatePath("/")`·`/dev-logs`. 신규 일기라 상세 경로는 재검증하지 않는다. 오류는 `forbidden`·`validation`(필드 오류)·`unknown`으로 분류하고 예외는 던지지 않는다. **GitHub URL check 위반은 제목·본문 check와 같은 `23514`이므로 오류 메시지의 제약 이름(`dev_logs_github_url_check`)으로 구분해** `githubUrl` 필드 오류로 돌려준다(Zod가 먼저 막지만 서버 직접 호출에 대비). 게시글 헬퍼와는 공통화하지 않았고 22-U에서 `updateDevLog`가 생길 때 판단한다
      - 게이트 해제 범위: `/dev-logs/new/page.tsx`의 `assertDevOnly()`와 메인·목록 섹션의 [게시] 노출 조건 `isDevOnlyOpen()`만 제거했다(`requireAdmin`·관리자 전용 노출은 유지). `DevLogForm`·`saveFormWithThumbnail`(폴더 `dev-logs`)·저장 후 `/dev-logs/{id}` 이동은 이미 구현돼 있어 코드 변경이 없다. **상세의 [수정]·[삭제]와 `?edit=1`은 22-U·22-D까지 그대로 닫혀 있다**(`updateDevLog`·`deleteDevLog`는 아직 더미)
      - 검증: 단위 `createDevLog` 9개(권한 거부 시 DB 미호출·검증 실패·버킷 밖과 `posts/` 썸네일 거부·성공 인자와 재검증 2개·null 인자·GitHub 위반·기타 오류 4종)를 포함해 745개 통과, `npm run check` 통과. 신규 로컬 E2E `e2e/dev-log-create.spec.ts` 5개(운영 Supabase 사용, `[e2e]` 접두어, 서비스 키로 정리, 시드 개발 일기 id 목록을 시작 시점과 매 테스트 뒤에 비교하는 `e2e/helpers/dev-log-seed.ts`): 비관리자 로그인 리디렉션, 게시 후 DB 저장·태그 매핑·GitHub 링크·상세 이동·목록과 메인 첫 카드 노출, GitHub URL을 비우면 null 저장과 링크 없음, 잘못된 GitHub URL의 필드 오류·미저장·입력 유지, [취소] 이탈 확인. **관리자 세션으로 실제 `save_dev_log` 성공 경로(RLS 포함)를 처음 검증했다**(SQL로는 `is_admin()`이 승인된 세션을 요구해 재현하지 못했다)
      - 프로덕션 빌드 서버(`next start`)에서 `dev-log-prod-gate.spec.ts`를 새 상태로 바꿔 확인했다: 방문자에게 [게시] 없음, 관리자에게 메인·`/dev-logs`의 [게시]와 `/dev-logs/new` 200(폼 표시), 비관리자는 307 로그인, 상세 [수정]·[삭제] 없음, 개발 일기 `?edit=1`·`/profile/edit`·`/weather-header` 404. 프로덕션 빌드 대상 25개(prod-gate·post-edit·post-create·dev-log-create) 통과
      - 보정: `smoke.spec.ts`의 프로덕션 게이트 목록에서 `/dev-logs/new`를 제거했다(사이트맵에 없어야 한다는 단언은 유효해서 유지). `post-edit.spec.ts`의 프로덕션 빌드 블록이 `/dev-logs/new` 404를 단언하고 있었는데 개발 서버로는 skip되어 가려져 있었다(프로덕션 빌드로 돌려 발견). 프로필 경로만 남기도록 고쳤다
      - 전체 E2E(개발 서버): 116개 중 106개 통과·9개 skip·1개 실패. 실패는 `login-profile.spec.ts`가 더미 표시 이름 "관리자"를 기대하는 기존 낡은 가정(Task 023에서 프로필과 함께 정비)이다. 정리 후 운영 DB는 시드 개발 일기 5·`dev_log_tags` 6·태그 4·글 7·`[e2e]` 0·Storage 객체 0이다
      - 검증하지 않은 것: 프로덕션 CDN 캐시에서 `revalidatePath("/")`·`/dev-logs`가 방문자 화면에 반영되는지는 푸시 후 확인한다. smoke의 "더미 게이트(프로덕션 빌드 전용)" 블록은 CI 전용이라 로컬에서 실행하지 못했고 같은 경로(상세 `?edit=1`·`/profile/edit`·`/weather-header`)를 curl과 프로덕션 빌드 E2E로 확인했다. 썸네일 이미지를 붙인 게시는 `createDevLog`의 `dev-logs/` 경로 검증을 단위 테스트로만 확인했다(업로드 연동 자체는 Task 020 E2E가 검증)
  - **22-R 생성물 읽기 검증** ✅ - 완료(2026-11-30)
    - [x] 메인 하단 최신 4개 카드·개발 일기 목록·상세에 나타나고, GitHub 링크 있는 카드·없는 카드가 모두 맞게 보이며, 상세 [목록으로]가 `page`를 복원한다
    - 수락: 4개 미만이면 있는 만큼만 보인다
    - 구현 메모(2026-11-30):
      - **읽기 코드 결함은 발견되지 않아** `src`의 읽기 계층·화면 코드는 수정하지 않았다(테스트만 추가). 신규 로컬 E2E `e2e/dev-log-create-read.spec.ts` 3개(운영 Supabase 사용, `[e2e]` 접두어·시드 개발 일기 id 목록을 시작 시점과 매 테스트 뒤에 비교·서비스 키로 정리)
      - 시나리오 A(실제 게시 폼으로 GitHub URL·새 태그·마크다운 본문을 가진 일기 작성): 상세의 h1·본문 마크다운 렌더·태그 칩(링크 없는 표시 전용)·GitHub 링크(새 탭), 메인 영역이 4개를 유지하고 첫 카드가 새 일기이며 요약에 마크다운 기호가 없고 카드 GitHub 링크 속성이 맞음, 목록 첫 카드와 마지막 페이지 번호(올림(전체/4)), **개발 일기에만 붙은 태그는 메인 게시글 사이드바에 나오지 않음**(두 엔티티가 `tags`를 공유하므로 확인), `/sitemap.xml`에 `/dev-logs/{id}` 포함
      - 시나리오 B(서비스 키로 만든 일기): GitHub 링크·태그가 있는 카드와 없는 카드가 한 목록에서 각각 맞게 보이고(없는 쪽은 GitHub 링크·태그 목록 없음), 앵커가 중첩되지 않으며, 카드 어디를 눌러도 상세로 이동하고 링크 없는 상세에는 GitHub 링크·태그 목록이 없음
      - 시나리오 C(`created_at`을 2000년으로 지정해 마지막 페이지로 보낸 일기): 앞 페이지는 4개, **마지막 페이지는 전체 mod 4개만(4개 미만이면 있는 만큼만)**, `?page=99`가 마지막 페이지로 보정(`aria-current` 포함), 카드를 열면 `?page=N`이 붙고 [목록으로]가 `/dev-logs?page=N`을 복원. 폼은 `created_at`을 정할 수 없어 이 시나리오와 B는 헬퍼 `seedDevLog`(`e2e/helpers/dev-log-seed.ts`, 이름이 `[e2e]`로 시작하지 않으면 예외)로 서비스 키 직접 생성한다. 기대값은 DB 개수로 계산해 시드 개수에 하드코딩하지 않는다
      - **4개 미만 수락 기준의 검증 방법**: 시드 5개를 지울 수 없어 운영 DB로 메인 영역만 4개 미만으로 만들 수는 없다. 대신 ① 목록 마지막 페이지의 실데이터(시나리오 C)와 ② 신규 단위 테스트 13개 — `DevLogSection`(7개)·`DevLogListSection`(6개): 0개는 빈 문구와 페이지 번호 없음, 2개는 2개만, 4개는 4개, 마지막 페이지 카드 링크의 `?page=`, 범위 밖 page의 보정값 사용, [게시]는 관리자에게만 — 로 채웠다. async 서버 컴포넌트를 렌더하지 못하는 Vitest 제약은 `@/lib/data`를 모킹하고 컴포넌트 함수를 직접 호출해 얻은 JSX를 렌더하는 방식으로 우회했다(프로젝트 관례는 E2E이므로 Suspense 스트리밍·실제 DB 값은 E2E가 맡는다). `[게시]` 조건을 일부러 깨뜨려 두 테스트가 정확히 실패함을 확인한 뒤 되돌렸다
      - 검증: 단위 758개(기존 745 + 13)·`npm run check` 통과. 전체 E2E(개발 서버): 119개 중 109개 통과·9개 skip·1개 실패. 실패는 `login-profile.spec.ts`가 더미 표시 이름 "관리자"를 기대하는 기존 낡은 가정(Task 023에서 프로필과 함께 정비)이다. 정리 후 운영 DB는 시드 개발 일기 5·`dev_log_tags` 6·태그 4·글 7·`[e2e]` 0·Storage 객체 0이다
      - 검증하지 않은 것: 프로덕션 CDN 캐시에서 `revalidatePath("/")`·`/dev-logs`가 방문자 화면에 반영되는지는 푸시 후 확인한다. 이 E2E는 개발 서버 기준이다. 개발 일기만 4개 미만인 상태의 메인 영역 실제 화면은 운영 DB로 재현하지 않았고 단위 테스트로만 확인했다
  - **22-U 수정** ✅ - 완료(2026-11-30)
    - [x] 상세 [수정] → `?edit=1` 수정 모드 전환(서버 가드, 이미 조회한 값으로 폼 초기화, 없는 id는 404)
    - [x] `updateDevLog` 실구현(`save_dev_log` 수정 경로), 이미 삭제된 일기는 안내 후 개발 일기 목록 이동, 저장·취소 후 읽기 모드 복귀
    - [x] 후처리: `/`, `/dev-logs`, 해당 상세 경로 재검증
    - [x] 게이트 해제: 개발 일기 `?edit=1` 수정 모드를 프로덕션에 연다
    - 수락: 수정 모드 전환과 저장 반영이 게시글과 같은 방식으로 동작한다
    - 구현 메모(2026-11-30):
      - DB 마이그레이션은 없다. 22-C가 미뤄 둔 `save_dev_log`의 수정 분기를 롤백되는 SQL로 처음 검증했다: 제목·본문·GitHub URL·썸네일 변경과 같은 id·`created_at` 유지, 태그 매핑 교체(`t1,t2` → `t3`)와 비우기, 잘못된 GitHub URL `23514`·없는 태그 `23503`·태그 11개 `22023`·없는 id `P0002`·공백 제목 `23514`(실패하면 직전 상태 유지), **관리자가 아닌 `authenticated`가 실제 시드 일기를 수정하면 0행 갱신으로 `P0002`이고 제목·본문·GitHub URL·태그 매핑 불변**. `updated_at` 갱신은 트리거가 `now()`를 써서 한 트랜잭션 안에서는 판별되지 않아 E2E로 확인했다(수정 후 값이 바뀌고 `created_at`은 그대로)
      - `updateDevLog`(`src/lib/data/actions.ts`): `getViewer` → id uuid 형식(아니면 DB 없이 `notFound`) → `readDevLogBefore`(수정 전 썸네일만 조회, 없으면 `notFound`, 오류·예외는 `unknown`) → `parseDevLogInput(input, 수정 전 썸네일)` → `save_dev_log`(기존 id) → `revalidatePath` `/`·`/dev-logs`·`/dev-logs/{id}`. 개발 일기는 slug가 없어 이전 경로 재검증이 필요 없다. **썸네일 허용 규칙은 게시글과 같다**: `dev-logs/` 경로이거나 수정 전 값과 같을 때만 허용해, 버킷 밖 기존 값이 있는 일기의 수정이 막히지 않는다. `callSaveDevLog`가 id를 받도록 일반화하면서 30줄을 넘어 **오류 분류를 `classifySaveDevLogError`로 분리**했다(GitHub URL 위반 `githubUrl` 필드 오류, `P0002` `notFound`, 그 외 `unknown`). **`createDevLog`는 메인·목록 2경로만 재검증하는 기존 동작을 유지**한다(새 일기는 상세 캐시가 없다). 게시글 헬퍼와는 공통화하지 않았다(slug·이전 경로 재검증이 달라 "같을 때만 공통화" 원칙)
      - 게이트 해제 범위: 상세의 `?edit=1`용 `assertDevOnly()` 2곳(`generateMetadata`·페이지)을 제거했고 `requireAdmin`·없는 id 404·noindex는 유지했다. `DevLogDetail`에 `showDelete`(기본 true)를 추가해 상세는 `isAdmin={viewer.isAdmin}`(수정은 프로덕션에도 노출)와 `showDelete={isDevOnlyOpen()}`(**삭제는 `deleteDevLog`가 아직 더미라 22-D 전까지 개발 환경에서만**)로 넘긴다. `DevLogForm`은 수정 모드(값 초기화·`githubUrl` null 처리·`notFound` 토스트와 `/dev-logs` 이동·`cancelHref` 복귀·썸네일 교체 시 저장 성공 뒤 이전 객체 삭제)가 이미 구현돼 있어 코드 변경이 없다. `deleteDevLog`도 그대로다
      - 검증: 단위 `updateDevLog` 8개·`DevLogDetail` `showDelete` 3개를 더해 769개(기존 758 + 11)·`npm run check` 통과. 변이 검증으로 썸네일 허용 규칙·`P0002` 분류·상세 재검증·`showDelete` 전달을 각각 깨뜨리면 의도한 테스트 1개만 실패함을 확인했다. 신규 로컬 E2E `e2e/dev-log-edit.spec.ts` 10개(서비스 키로 만든 `[e2e]` 일기만 대상): 같은 URL `?page=2&edit=1`과 기존 값(GitHub URL·태그)·읽기 모드 버튼 부재, 저장 후 읽기 모드 반영과 메인·목록 첫 카드 갱신, GitHub URL 비움 null 저장, 잘못된 GitHub URL의 필드 오류·미저장·입력 유지, **이미지 교체·제거 시 저장 성공 뒤 이전 `dev-logs/` 객체 삭제**(Task 020이 미뤄 둔 개발 일기 쪽 실데이터 검증), 폼을 연 사이 삭제되면 안내 후 `/dev-logs` 이동, 변경 후 [취소] 이탈 확인과 `page` 유지, 없는 id `?edit=1` 404, 방문자 `?edit=1`의 로그인 리디렉션(`next`에 `edit`·`page` 보존)
      - **시드 보호 강화**: 수정 E2E는 시드 개발 일기를 건드릴 수 있는 첫 테스트라 `e2e/helpers/dev-log-seed.ts`의 스냅샷을 id만이 아니라 `id|updated_at|title` 지문(`snapshotSeedDevLogs`)으로 바꿨다. 임시 비시드 행을 만들어 수정하면 실제로 실패함을 확인한 뒤 지웠다. `seedImage`에 폴더 인자(기본 `posts`, `dev-logs` 지원)를 추가했다
      - 프로덕션 빌드 서버(`next start`)에서 관리자에게 [수정]만 보이고(`[삭제]` 없음) `?edit=1` 수정 모드가 같은 URL에서 열리며 기존 제목이 채워지고 [취소]로 상세에 돌아온다. 방문자 `?edit=1`은 307 로그인, 없는 id `?edit=1`·`/profile/edit`·`/weather-header`는 404. 프로덕션 빌드 대상 39개(`dev-log-prod-gate` 4개로 개편·`post-edit`·`dev-log-edit`·`dev-log-create`·`dev-log-create-read`·`post-create`) 통과
      - 전체 E2E(개발 서버): 129개 중 119개 통과·9개 skip·1개 실패. 실패는 `login-profile.spec.ts`가 더미 표시 이름 "관리자"를 기대하는 기존 낡은 가정(Task 023에서 프로필과 함께 정비)이다. 정리 후 운영 DB는 시드 개발 일기 5(수정 시각 5개 모두 원래 값)·`dev_log_tags` 6·태그 4·글 7·`[e2e]` 0·Storage 객체 0이다
      - 보정: `smoke.spec.ts`의 더미 게이트 목록(CI 전용)에서 개발 일기 `?edit=1`을 제거했다. 게이트가 없어져 DB를 읽게 되므로 남기면 Supabase 환경이 없는 CI에서 실패했을 항목이다. `dev-log-prod-gate.spec.ts`는 "수정만 열림"으로 고쳤다
      - 검증하지 않은 것: 프로덕션 CDN 캐시에서 `revalidatePath`가 메인·목록·해당 상세에 반영되는지는 푸시 후 확인한다. smoke의 "더미 게이트(프로덕션 빌드 전용)" 블록은 CI 전용이라 로컬에서 실행하지 못했고 같은 경로를 curl과 프로덕션 빌드 E2E로 확인했다. DB 오류로 수정이 실패하는 경로는 E2E로 재현하기 어려워 단위 테스트로만 확인했다
  - **22-D 삭제** ✅
    - [x] `deleteDevLog`: DB 삭제 → Storage 삭제 순서, 삭제 성공·대상 없음 모두 개발 일기 목록으로 이동, 토스트 "개발 일기가 삭제되었습니다"
    - 수락: 삭제한 개발 일기가 메인 영역·목록에서 사라지고 상세 URL은 404다
    - **구현 메모(2026-11-30)**
      - 마이그레이션(DB 변경)은 없다. 롤백 전용 SQL로 확인한 사실: `dev_log_tags`는 FK on delete cascade로 함께 지워지고 `tags`는 남으며, 삭제 정책은 `is_admin()`이라 익명·비관리자 삭제는 오류 없이 0행이다(앱은 이를 notFound로 본다)
      - `deleteDevLog`: 관리자 재검증 → id uuid 형식(아니면 DB 없이 notFound) → `readDevLogBefore`로 썸네일 조회 → `delete().select("id")`(0행이면 notFound "이미 삭제된 개발 일기입니다.") → `/`·`/dev-logs`·`/dev-logs/{id}` 재검증 → `removeBucketImage(썸네일, "dev-logs")`. DB 삭제 성공이 기준이라 Storage 정리 실패는 로그만 남기고 성공 처리한다(고아 파일 허용). `deletePost`와 구조를 맞췄고 `dummyDevLogs` 의존은 사라졌다
      - 게이트 해제: 상세의 `showDelete={isDevOnlyOpen()}`를 제거했다(`DevLogDetail`·`AdminActions`의 `showDelete` prop은 기본 true로 남겨 둠). `DeleteButton`은 개발 일기용 문구·토스트·`/dev-logs` 이동·notFound 안내가 이미 있어 변경이 없다
      - 단위 테스트 8개(권한·uuid·조회 없음·0행·재검증과 `dev-logs` 폴더 정리·DB→Storage 순서·썸네일 없음·오류/예외)를 추가했고, 폴더·순서·상세 재검증·0행 분기 변이가 각각 의도한 테스트에서 실패함을 확인했다. 전체 776개 통과
      - E2E `dev-log-delete.spec.ts` 6개: 삭제 후 메인 영역·목록에서 사라지고 상세 HTTP 404(헤더·main 1개)·sitemap 제외·DB와 태그 연결·Storage 객체 삭제, 다이얼로그를 연 사이 이미 삭제된 일기는 안내 후 `/dev-logs` 이동, [취소]·Esc는 아무것도 지우지 않음, 썸네일 없음·버킷 밖 썸네일은 DB만 삭제, `posts/` 이미지를 가리키는 일기를 지워도 그 이미지는 남음. `dev-log-prod-gate.spec.ts`는 관리자에게 [수정]·[삭제]가 보이고 삭제는 다이얼로그를 열어 [취소]까지만 확인한다(시드 일기를 지우지 않기 위해)
      - 전체 E2E(개발 서버) 135개 중 125개 통과·9개 skip·1개 실패(기존 `login-profile.spec.ts`의 더미 이름 가정, Task 023에서 정비). 프로덕션 빌드 대상 50개 통과. 정리 후 운영 DB는 시드 개발 일기 5·`dev_log_tags` 6·태그 4·글 7·`[e2e]` 0·Storage 객체 0이다. `npm run check` 통과
      - 검증하지 않은 것: 프로덕션 CDN 캐시에서 `revalidatePath`가 메인·목록·해당 상세에 반영되는지는 푸시 후 확인한다. Storage 정리 실패(고아 파일)·DB 오류 경로는 E2E로 재현하기 어려워 단위 테스트로만 확인했다
  - 테스트: Playwright — 게시(22-C) → 메인 영역·목록 노출(22-R) → 수정 모드 전환·저장·반영(22-U) → 삭제 후 404(22-D) 순서의 시나리오, [취소] 이탈 확인, [목록으로] `page` 복원
  - 참조: PRD 2.6.1, 4.1 수정 모드·쓰기 버튼 동작 상세, 4.4 서버 액션, 4.5

- **Task 023: 프로필 수정 저장 (U)** (F021) ✅
  - [x] `updateProfile` 실구현(Task 005 더미 교체): 관리자 재검증 → 새 이미지 업로드 → `profiles` 갱신 → 이전 이미지 삭제(갱신 실패 시 새 이미지 삭제)
  - [x] 이름·이미지 저장, 저장/취소 후 메인 이동
  - [x] 헤더 중앙 프로필 즉시 반영(`revalidatePath`), 이후 로그인에서 수정값이 덮어써지지 않는지 확인
  - [x] 게이트 해제: `/profile/edit`를 프로덕션에 연다
  - **구현 메모(2026-11-30)**
    - 마이그레이션(DB 변경)은 없다. 롤백 전용 SQL로 익명·승인 세션 없는 `authenticated`의 `profiles` update는 0행, insert는 42501로 막힘을 확인했다(쓰기 정책은 `id = auth.uid() AND is_admin()`)
    - `updateProfile`: 관리자 재검증 → 토큰(`getClaims`)의 본인 id → 수정 전 이미지 조회 → `profileFormSchema` + 이미지 주소 규칙(비었거나 이 버킷 `profile/` 경로이거나 **수정 전 값과 같을 때만** 허용, 22-U 규칙과 동일) → `profiles` **upsert**(행이 없어도 동작, RLS가 본인·관리자 한정) → `revalidatePath("/")`. RLS 거부 42501은 forbidden, 이름 check 위반 23514는 필드 오류, 그 외는 unknown이다
    - 업로드·정리 순서는 클라이언트의 `saveWithImage`(폴더 `profile`, 수정 모드)가 맡는다: 새 이미지 업로드 → `updateProfile` → 성공 시 이전 객체 삭제, 실패 시 새 객체만 삭제, 업로드 실패 시 저장하지 않고 입력 유지. `ProfileForm`이 이를 연결했고 `/profile/edit`의 `assertDevOnly()`를 제거했다(`requireAdmin` 유지)
    - 서버는 파일 본문을 받지 않고 이미지 주소만 검증한다. 형식·용량(PNG/JPG/GIF/WEBP·5MB)의 실제 강제는 Storage 버킷 제한과 클라이언트 선검증에 의존한다
    - 단위 테스트: `updateProfile` 10개(변이 6종이 각각 의도한 테스트에서 실패), `ProfileForm` 업로드·교체·제거·실패 6개 추가(변이 2종 확인). 전체 791개 통과
    - E2E `profile-edit.spec.ts` 5개(운영 실데이터 `profiles` 1행을 시작 시 기록해 매 테스트 뒤 복원하고 `profile/` 객체 삭제): 이름 변경의 헤더 반영(새로고침 포함), 이미지 업로드 → 교체 시 이전 객체 삭제 → 제거 시 null, 이름만 변경 시 이미지·객체 불변, `ensureProfile`과 같은 upsert(`ignoreDuplicates`)가 수정값을 덮어쓰지 않음, 31자 필드 오류. 기존 정비: `login-profile.spec.ts`(더미 이름 "관리자" 가정 제거 — 알려진 실패 1건 해소), `smoke.spec.ts`의 더미 게이트 목록에서 `/profile/edit` 제거, `post-edit.spec.ts`의 404 단언 제거, `dev-log-prod-gate.spec.ts`는 방문자 307 로그인과 관리자 폼 열림 확인으로 교체
    - 전체 E2E(개발 서버) 138개 중 130개 통과·8개 skip·**실패 0**. 프로덕션 빌드 대상 55개 통과. 정리 후 운영 DB는 프로필 `profile0919`·이미지 null(원래 값)·시드 개발 일기 5·`dev_log_tags` 6·태그 4·글 7·`[e2e]` 0·Storage 객체 0이다. `npm run check` 통과
    - 검증하지 않은 것: `revalidatePath("/")`의 효과는 E2E로 관찰되지 않는다. 메인이 쿠키를 읽는 동적 렌더링이라 개발 서버·프로덕션 빌드 모두 호출을 지워도 헤더가 즉시 갱신됐다(단위 테스트만 호출을 고정한다). 프로덕션 CDN 캐시 동작은 푸시 후 확인한다. 실제 로그인 화면 흐름(새 IP의 이메일 코드 단계)으로 수정값 유지를 확인하지는 않았고, `ensureProfile`과 같은 upsert 호출을 서비스 키로 실행해 확인했다
  - 참조: PRD 4.4 서버 액션, 4.5 프로필 수정 페이지

### Phase 8: 검토·보완·마무리 ✅

- **Task 024: 통합 테스트·보안 점검**
  - [x] E2E: 방문자 읽기, 관리 UI 비노출, 비관리자 리디렉션, 로그인 실패(등록하지 않은 ID/PW, `signUp` 차단), 글·일기·프로필 CUD
  - [x] 버튼별 시나리오 점검(PRD 4.1): [작성]·[게시]·[수정](같은 페이지 수정 모드 전환)·[저장]·[취소]·[삭제](다이얼로그)·[목록으로]·[추가], 메인 외 페이지에 날씨 연출 없음
  - [ ] 날씨 66개 조합(날씨 11 × 시간대 6) 시각 확인과 글자 대비 점검, 중급 모바일 60fps·레이아웃 이동 없음 확인 — 글자 대비·66개 렌더·모바일 레이아웃 이동은 자동 검증 완료, **사람이 보는 시각 확인과 실기기 60fps는 남음**(아래 메모)
  - [x] RLS 재검증(비로그인/비허용/관리자), 보안·성능 어드바이저 점검
  - [x] 프로덕션에서 모든 경로의 게이트 상태 확인(열려야 할 경로는 200, 비관리자의 작성·수정·프로필 접근은 리디렉션), 메인 외 페이지에서 `/api/weather` 호출 없음(네트워크 로그), 테스트 데이터(`[e2e]`) 잔여 확인
  - **구현 메모(2026-11-30)**
    - 공백 분석: 기존 E2E 18개 spec을 항목별로 매핑해 공백 4건만 보강했다. 신규 `e2e/admin-ui-gate.spec.ts` 9개(열린 경로 4곳의 방문자 HTML·화면에 관리 링크·버튼 없음, 개발 일기·게시글 `?edit=1`의 `next`에 tag·page·edit 보존, 메인 외 3경로에 하늘·시계 요소 없음과 메인 비교 기준, 관리자 헤더 [작성]·[프로필] 이동). 변이(헤더 관리자 분기·`data-time` 속성 제거)로 실패를 확인한 뒤 원복했다
    - **결함 발견·수정**: 모바일(375px) 메인 헤더가 로딩 중 68px 밀렸다(CLS 0.158, 프로덕션 빌드에서도 재현). 마운트 후 시계·날짜 폭이 넓어져 날씨 스켈레톤이 다음 줄로 내려가고, 날씨 API가 실패하면 스켈레톤이 사라져 다시 0.073이 움직였다. `weather-info.tsx`는 640px 미만에서 처음부터 세로 배치(`max-sm:flex-col`)로, `header-view.tsx`는 모바일 슬롯 최소 높이를 230px(`sm` 이상 136px)로 고정했다. 수정 뒤 폭 320~1024px에서 CLS 0.0004 이하, API 502·지연 케이스도 통과, 프로덕션 실측 0.0005
    - 신규 `e2e/weather-quality.spec.ts` 3개: 미리보기 66개 고유 조합 렌더(`WEATHER_SHOT_DIR`을 주면 스크린샷 66장 저장), 모바일 CLS 두 경우(상한 0.02). 미리보기는 개발 서버 전용이라 프로덕션 빌드에서는 실행하지 않는다
    - RLS: 롤백되는 트랜잭션에서 익명·비허용 사용자·허용 목록이지만 미승인 세션·승인 관리자 4개 역할로 테이블 11개와 Storage를 31개 항목 검증했고 기대와 모두 일치(쓰기는 승인 관리자만, 초안 글은 승인 관리자에게만 보임, 보안 테이블 5개는 승인 관리자도 42501, 타인 id의 `profiles` insert와 다른 버킷의 Storage insert는 관리자도 거부). 연결 테이블은 앞선 삭제가 영향을 줘 별도로 재검증했다. 마이그레이션은 만들지 않았다
    - 어드바이저(보안): `rls_enabled_no_policy` 5건은 서비스 키 전용 설계대로이고, `is_admin()`의 anon·authenticated 실행 경고는 RLS 정책이 호출하는 함수라 유지(반환값은 호출자 본인의 관리자 여부뿐, 익명은 false 확인). **누출된 비밀번호 보호(HaveIBeenPwned)는 꺼져 있다 — Supabase 대시보드 설정이라 Task 026에서 켤지 결정**. 성능: `admin_verified_sessions_user_id_idx` 미사용(외래 키 보조 인덱스라 유지)
    - 프로덕션: 푸시 전에는 로컬 main보다 19커밋 뒤처져 `/dev-logs/new`·`/profile/edit`·개발 일기 `?edit=1`이 404였다(코드 결함 아님). 푸시·배포 뒤 18개 경로가 모두 기대와 일치했다(열린 경로 200, 없는 slug·id·uuid 아님 404, 비관리자 작성·수정·프로필 307 로그인에 쿼리 보존, `/weather-header` 404). 방문자 HTML에 관리 링크 없음, `/api/weather`는 메인에서만 호출(다른 5경로 0회)
    - 전체 E2E(개발 서버) 150개 중 142개 통과·8개 skip·**실패 0**, 단위 791개 통과, `npm run check` 통과. 정리 뒤 운영 DB는 글 7·개발 일기 5·태그 4·프로필 `profile0919`·`[e2e]` 0·Storage 객체 0이다
    - 검증하지 않은 것: 날씨 66개 조합을 사람이 눈으로 보는 확인(스크린샷 66장은 `WEATHER_SHOT_DIR`로 다시 만들 수 있고 2장만 확인), 중급 모바일 실기기 60fps, 관리자 로그인 상태의 프로덕션 쓰기 흐름(이전 Task의 E2E와 사용자 확인에 의존), 프로덕션 CDN 캐시 동작
  - 참조: PRD 4.1 버튼 동작, 4.4 날씨 헤더

- **Task 025: 보완** ✅ (2026-11-30, 사람이 보는 날씨 66조합 확인과 실기기 60fps는 하지 않음)
  - [x] 접근성(키보드·포커스·aria, `prefers-reduced-motion`·애니메이션 일시정지 동작), 반응형, 빈·오류·로딩 상태 점검
  - [x] 날씨 팔레트·입자 개수 최종 확정(구현된 UI 값 = 확정값, PRD 4.4 ③·④·⑥ 대조)
  - [x] **더미 게이트 헬퍼와 더미 데이터, 더미 뷰어 미리보기 코드 제거**, 개발 전용 `/weather-header` 미리보기는 **유지**(66조합 E2E가 사용, 프로덕션은 404), 문구 정리
  - [x] **태그 삭제(연결된 글·개발 일기 0개인 태그만)**: 마이그레이션·`deleteTag`·폼의 삭제 UI·테스트
  - [x] `npm run check`(lint + typecheck + test + build) 통과
  - **구현 메모(2026-11-30)**
    - 더미 제거: `src/lib/data/dummy/` 삭제, 더미 서술 주석·테스트 픽스처 경로(`/dummy/` → `/images/`) 정리. `dev-gate.ts`는 `assertDevOnly` 하나로 줄이고(`isDevOnlyOpen` 제거) `(dev)` 그룹의 `/weather-header`만 닫는다. `getViewer` 더미 전환 코드는 이전 Task에서 이미 없었다
    - **태그 삭제는 정책이 아니라 DB 함수로 구현**했다. `post_tags`·`dev_log_tags`의 `tag_id` FK가 `on delete cascade`이고 `tags_delete_admin` 정책이 이미 있어, 정책만으로 delete를 열면 사용 중인 태그를 지울 때 연결이 조용히 끊긴다. `delete_unused_tag(p_tag_id)`(마이그레이션 `20261130122144`, security invoker·authenticated만, 되돌림 SQL 주석)는 태그 행을 `for update`로 잠근 뒤 연결이 없을 때만 지운다. 롤백되는 트랜잭션에서 익명 거부·비관리자 false·연결 있는 태그 false(태그·연결 유지)·연결 없는 태그 true를 확인했고 어드바이저(보안·성능)에 새 경고는 없었다
    - `deleteTag`(`actions.ts`): 관리자 재검증 → uuid 형식 → RPC. 지워지지 않고 태그가 남아 있으면 `conflict`("사용 중인 태그는 삭제할 수 없습니다"), 이미 없으면 성공. 표시용 `getTagOptions`(`reads-posts.ts`)는 글(초안 포함)·개발 일기 연결 수 `usageCount`를 함께 돌려주며 작성·수정 경로 4곳이 `getTags` 대신 쓴다(`getTagCounts`는 공개 글 기준이라 쓸 수 없다)
    - UI: 로드맵은 "후보 목록에 [삭제]"였으나 목록 항목(`role="option"`) 안에 버튼을 두면 접근성 구조가 어긋나 **입력창 아래 "사용하지 않는 태그" 칩 목록(`unused-tag-list.tsx`)** 으로 구현했다. 연결 0개(또는 이번 화면에서 새로 만든)이고 선택되지 않은 태그에만 [삭제]가 있고 확인 다이얼로그를 거친다
    - 접근성·반응형 점검(경로 6개 × 폭 320·375·768·1024·1440px): 가로 넘침 0, `h1`·`main` 각 1개, `alt` 누락·이름 없는 버튼·라벨 없는 입력 0, 키보드 순서·포커스 링·다이얼로그 포커스 순환/복귀·콤보박스 aria 정상, reduced-motion 적용 시 실행 중 애니메이션 0개(미적용 540개), 빈 태그·초과 페이지·빈 로그인 제출 상태 정상. 일시정지는 자동(탭 숨김·화면 밖) 방식이라 사용자용 버튼은 없다(PRD대로)
    - **결함 수정 2건**: `SectionErrorBoundary`의 [다시 시도]가 상태만 초기화해 서버 컴포넌트 오류를 다시 받지 못했다 → `router.refresh()`와 초기화를 한 전환에서 하도록 고치고 테스트 3개 추가(`refresh` 호출까지만 단위 검증, 실제 서버 오류 복구는 재현하지 못함). 개발 일기 카드·상세의 GitHub 링크 높이가 16px이라 `min-h-6`(24px)을 적용
    - 날씨 값 확정: `theme.ts`·`effects.ts`·`scene.ts`·CSS를 PRD 4.4 ③(18색)·④(11종)·⑤·⑥과 대조해 모두 일치했고 코드 값을 확정값으로 삼았다. PRD에는 빠져 있던 진눈깨비 빗줄기 길이(10~18px)와 확정 문구를 추가했다
    - 테스트: 신규 `e2e/tag-delete.spec.ts` 3개(연결 없는 태그 삭제·취소·화면이 열린 사이 연결된 태그 거부, 종료 시 `[e2e]` 정리). 전체 E2E(개발 서버) 153개 중 145개 통과·8개 skip·**실패 0**, 단위 799개, `npm run check`·`format:check` 통과. 작업 당시(정리 뒤) 운영 DB는 글 7·개발 일기 5·태그 4(시드: 개발·Next.js·Supabase·일상)·`[e2e]` 0·Storage 객체 0이었다
    - **현재 기준(2026-11-30, 사용자가 시드를 삭제한 뒤 조회)**: 운영 DB는 `posts` 0·`dev_logs` 0·`tags` 0·`post_tags` 0·`dev_log_tags` 0·Storage `thumbnails` 객체 0이고 `profiles` 1(`profile0919`, 아바타 없음)·`admin_allowlist` 1만 남았다. 태그는 글을 지워도 자동으로 지워지지 않는 독립 테이블이라 연결이 없어진 시드 태그가 남았고, 일상(개발 일기 연결을 먼저 뺀 뒤)과 나머지 3개를 모두 [삭제] UI로 지웠다 — 연결 있는 태그는 "사용 중" 거부, 연결 없는 태그는 삭제됨을 운영 DB에서 확인했다. 앞의 "글 7·일기 5·태그 4"는 작업 당시 값이다
    - **시드 데이터가 없는 상태의 영향**: 시드 글·개발 일기가 있다고 가정하는 로컬 E2E(`main-page`·`post-detail`·`post-delete`·`post-edit`·`post-form`·`dev-log-create`·`dev-log-edit`·`dev-log-delete` 등)는 지금 DB에서 실패하거나 skip될 수 있다. 시드를 다시 입력하거나 spec이 직접 시드를 만들도록 고치기 전에는 전체 E2E 통과 수치가 위 기록과 다르다
    - 검증하지 않은 것: 날씨 66개 조합을 사람이 눈으로 보는 확인(스크린샷 66장은 `WEATHER_SHOT_DIR`로 다시 만들 수 있음), 중급 모바일 실기기 60fps, 작성·수정·프로필 폼과 [삭제]·[나가기] 다이얼로그의 키보드 점검(같은 `ui/dialog`를 쓰나 따로 보지 않음), 스크린 리더 낭독, 프로덕션에서의 태그 삭제(푸시 전이라 로컬에서만 확인)
  - 참조: PRD 4.4 날씨 헤더, F010 태그

- **Task 026: 운영 점검·문서** ✅ (2026-12-01)
  - [x] Vercel 환경 변수와 Supabase 대시보드 설정(가입 끔, 익명 로그인 끔) 재확인
  - [x] Open-Meteo 출처 표기(링크)가 메인에 표시되는지 확인(이용 조건은 2026-10-13에 확인했고 **배포 시점에 약관을 재확인**: 비상업 무료, 일 10,000회, CC BY 4.0. 광고·구독을 붙이면 유료 플랜 필요)
  - [x] 운영 스모크 테스트(로그인·작성·업로드·프로필 수정·날씨), README 갱신, CLAUDE.md는 Task 004에서 갱신했으므로 최종 상태와 어긋난 부분만 보정
  - **구현 메모(2026-12-01)**
    - 설정: 사용자가 대시보드에서 신규 가입 끔·익명 로그인 끔·Email만 사용·Vercel Production 환경 변수 5종 존재·`E2E_*` 없음을 확인했다. SQL로 `auth.users` 1명·익명 0·미확인 0을 교차 확인했고 어드바이저에 새 경고는 없다. **누출된 비밀번호 보호(Task 024에서 이월)는 Pro 플랜 이상 기능이라 켜지 못했다(미적용 결정).** 어드바이저 WARN이 계속 남으며 Pro로 올리면 켠다. 그동안은 새 IP 이메일 코드와 5회 실패 차단이 보완한다
    - 출처·약관: 프로덕션 메인의 "Weather data by Open-Meteo.com" 링크(`https://open-meteo.com/`, 새 탭, `noopener noreferrer`)를 데스크톱·모바일 화면에서 확인했다. `/dev-logs`·`/login`에는 링크가 없고 `/api/weather`는 메인에서만 호출된다. 이용 약관·라이선스 페이지를 다시 읽어 일 10,000·시간 5,000·분 600회, 광고·구독 없는 개인 사이트는 비상업 무료, CC-BY 표기가 2026-10-13 기록과 같음을 확인했고 PRD는 고치지 않았다. 광고·구독 계획은 없다
    - 운영 스모크(사용자가 새 IP 코드 단계까지 직접 로그인): 방문자 경로 10곳(200·404·307)과 방문자 HTML에 관리 링크 없음, 썸네일 포함 게시글 작성·태그 생성·메인·sitemap 노출, 개발 일기 게시, 프로필 이미지 업로드·원복, [삭제] 다이얼로그로 개발 일기·글 삭제(삭제한 글 URL은 404), 연결 없는 태그 삭제(Task 025 메모의 "프로덕션 태그 삭제 미확인" 해소), 로그아웃을 모두 통과했다. 종료 뒤 posts·dev_logs·tags·post_tags·dev_log_tags·Storage 객체가 모두 0이고 `profiles`는 `profile0919`·아바타 없음으로 복구했다
    - 문서: README를 현재 스택·환경 변수·구조·테스트·배포 기준으로 다시 썼고, 운영 점검 절차를 `docs/operations-checklist.md`로 남겼다(로드맵 문구에 없던 추가 항목). CLAUDE.md는 [게시] 버튼의 프로덕션 노출 2곳·더미 제거·서버 액션 연결 서술 4곳만 보정했다
    - 검증하지 않은 것: 게시글·개발 일기 수정(`?edit=1`) 저장 흐름의 운영 확인, 로그인 5회 실패 차단·알림 메일(본인 IP 차단 위험으로 하지 않음), 5MB 경계·큰 이미지 업로드(1x1 PNG만 사용), 날씨 66개 조합의 사람 눈 확인과 모바일 실기기 60fps(Task 024·025에서 이월, 하지 않음)

---

## 착수 전 결정 항목

- ~~로그인 폼 CAPTCHA 적용 여부~~: 적용하지 않기로 결정(2026-11-17, Task 016)
- 로그인 ID의 이메일 형식 확정(실제 이메일이 아니어도 되는지)
- 기본 프로필 이미지 파일 준비: Task 007 전 (프로덕션 헤더의 폴백 프로필에 필요)
- 인증·쓰기 E2E를 CI에서 돌릴지(시크릿·관리자 계정 필요) 아니면 로컬 전용으로 둘지: Task 016 전
- ✅ 결정됨(2026-11-21, Task 018): 실데이터 **읽기** E2E는 로컬 전용으로 두고 CI에서는 skip한다. CI에는 Supabase 환경 변수가 없어 DB를 읽는 페이지가 오류 화면이 되므로 CI에는 DB와 무관한 smoke만 남긴다(시크릿은 넣지 않음)
- 개발용과 운영용 Supabase 프로젝트를 분리할지(분리하면 테스트 데이터 규칙이 불필요, 기본은 분리하지 않음): Task 014 전
- ✅ 결정됨(2026-10-20): `/api/weather` JSON 응답에는 출처 필드를 넣지 않고 화면의 출처 링크만 둔다(Task 008-1)
- `/api/weather`에 `Cache-Control: s-maxage`를 도입할 시점(기본은 트래픽 부담이 생길 때, 전제는 `Set-Cookie` 없음): 필요 시
- ✅ 결정됨(2026-10-14): 브랜치 없이 main에서 직접 개발하고, 더미는 프로덕션에서 게이트로 닫는다(배포 정책)
- ✅ 결정됨(2026-10-13): 날씨 조회는 클라이언트가 `/api/weather`를 폴링하는 방식, 날씨 헤더 사양은 구현된 UI 기준, 테스트 오버라이드는 두지 않음(`forceWeather`/`forceTime` + `page.route`, PRD 가정 22), 번개·안개는 구현돼 포함
- ✅ 결정됨(2026-10-20): 달 위상·구름 이동·일출·일몰 연속 보간 등 PRD 4.4 ⑩의 개선 후보는 MVP에서 제외한다
- ✅ 결정됨(2026-10-20): 글자 대비 미달은 조합별 어둠 막으로 해결했다(하늘색 조정은 대안으로 남김)
- 목록 스크롤 위치 복원 여부(PRD 가정 23, 기본은 복원 안 함): Task 009 전
- ✅ 결정됨(2026-11-22, Task 020): 삭제 후 Storage 고아 파일 정리 도구는 만들지 않는다(PRD 가정 24 기본안). 정리 실패·저장 호출 예외로 남는 고아 파일은 허용한다
- 위 외의 PRD 6절 가정(20~27)은 PRD의 기본안대로 진행한다
- 구현 시 확인: Supabase 대시보드의 "신규 가입 허용" 설정 위치 (Vercel 요청 본문 한도·Storage 삭제 권한 동작은 Task 020에서 확인 완료)
