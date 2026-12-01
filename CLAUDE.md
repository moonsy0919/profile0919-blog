# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 주요 명령어

```bash
npm run dev         # 개발 서버 (http://localhost:3000)
npm run build       # 프로덕션 빌드
npm run lint        # ESLint 검사 (lint:fix로 자동 수정)
npm run typecheck   # 라우트 타입 생성 + tsc --noEmit
npm run format      # Prettier 적용 (format:check로 검사)
npm run test        # Vitest 단위 테스트 1회 실행 (test:watch는 감시 모드)
npm run test:e2e    # Playwright E2E (포트 3100, 최초 1회 npx playwright install chromium)
npm run check       # lint + typecheck + test + build
```

- 단위 테스트는 `src/**/*.test.ts(x)`, E2E 테스트는 `e2e/`에 둔다. async Server Component는 Vitest가 지원하지 않으므로 E2E로 검증한다.
- `src/components/ui/`(shadcn 생성 코드)는 Prettier 대상에서 제외되어 있다.
- `AGENTS.md`는 `next dev`가 자동으로 갱신하는 블록이 있으므로 직접 편집하거나 포맷하지 않는다.

## 기술 스택 및 버전 주의사항

- **Next.js 16.3.6** — 학습 데이터 기준과 다른 breaking changes 포함. 반드시 `node_modules/next/dist/docs/` 문서를 먼저 읽을 것 (AGENTS.md 지시).
- **React 19.2.4** — `params`가 Promise로 변경됨: `const { id } = await params` 방식으로 사용.
- **TailwindCSS v4** — `tailwind.config.js` 없음. CSS 변수와 `@theme {}` 블록으로 `globals.css`에서 직접 관리.
- **shadcn/ui** — `npx shadcn@latest add <component>`로 컴포넌트 추가. 스타일은 `base-nova`(Radix UI가 아닌 `@base-ui/react` 기반), 아이콘은 lucide.

## 아키텍처

```
src/
├── app/                   # App Router 루트
│   ├── layout.tsx         # 루트 레이아웃: 폰트, ThemeProvider, skip link, Toaster (헤더·main은 그룹 레이아웃이 렌더링)
│   ├── (main)/            # 메인(/) — 확장형 헤더 (layout.tsx, page.tsx). 게시글 영역(`posts` 실데이터, Task 018)과 개발 일기 영역(`dev_logs` 실데이터, Task 019)은 프로덕션에도 열려 있고 각각 Suspense·SectionErrorBoundary로 감싼다. 개발 일기 영역의 관리자 [게시]는 `createDevLog` 실연동(Task 022-C)으로 프로덕션에도 보인다
│   ├── (site)/            # 그 외 페이지 — 압축형 헤더. 게시글 상세(posts/[slug])는 `posts` 실데이터(Task 018)로 읽기 모드가 프로덕션에 열려 있고(없는 slug는 HTTP 404, 관리자 [수정]·[삭제]와 `?edit=1` 수정 모드는 `updatePost`·`deletePost` 실연동(Task 021-U·021-D)으로 프로덕션에도 열려 있고 비관리자의 `?edit=1`은 `/login?next=`로 보낸다), 개발 일기 목록(dev-logs)·상세(dev-logs/[id])도 `dev_logs` 실데이터(Task 019)로 읽기 모드가 프로덕션에 열려 있다(없는 id·uuid가 아닌 id는 HTTP 404, 관리자 [수정]·[삭제]와 `?edit=1` 수정 폼은 `updateDevLog`·`deleteDevLog` 실연동(Task 022-U·022-D)으로 프로덕션에도 열려 있고 비관리자의 `?edit=1`은 `/login?next=`로 보낸다), 작성 폼: posts/new(PostForm — Task 021-C에서 프로덕션에 열림, `requireAdmin`만 거침)·dev-logs/new(DevLogForm — Task 022-C에서 프로덕션에 열림, `requireAdmin`만 거침), 폼 화면: login(LoginForm, 프로덕션에 열림 — 이미 로그인한 관리자는 `next`로 보냄)·profile/edit(ProfileForm, getProfile 값으로 초기화 — Task 023에서 프로덕션에 열림, `requireAdmin`만 거침). 작성 페이지·프로필 수정 페이지와 상세 `?edit=1`은 `requireAdmin`으로 비관리자를 `/login?next=`(edit=1·tag·page 포함)로 보낸다(Task 016)
│   ├── (dev)/             # 개발 전용 — layout에서 assertDevOnly()(프로덕션 404), weather-header 미리보기(날씨 11종 × 시간대 6종 = 66개 조합)
│   ├── api/weather/       # 공개 날씨 API (Route Handler). Open-Meteo 서울 고정, API 키 불필요, 30분 서버 데이터 캐시 + CDN 캐시(`s-maxage=600, stale-while-revalidate=3600`, 502는 `no-store`), 3초 타임아웃, 실패 시 502. 조회 로직은 `lib/weather/fetch-weather.ts`가 갖고 이 라우트와 헤더 서버 렌더링이 함께 쓴다
│   ├── not-found.tsx      # 일치하는 경로가 없는 URL의 404 페이지 (PageShell 압축형 헤더 포함 — 이 경로에는 그룹 레이아웃이 없다). 본문은 components/not-found-content.tsx를 공유한다. `(site)` 그룹 안에서 notFound()가 호출되는 경우(없는 글 slug·개발 일기 id, 프로덕션에서 닫힌 경로)는 `(site)/not-found.tsx`가 처리하며 본문만 그린다(헤더·main은 (site) 레이아웃이 이미 그리므로, 루트 404를 그대로 쓰면 헤더·main이 두 번 나온다)
│   ├── error.tsx          # 세그먼트 오류 페이지 ("use client", retry prop 사용, 압축형 헤더 포함)
│   ├── global-error.tsx   # 루트 레이아웃 오류 페이지 (html/body 직접 렌더링)
│   ├── robots.ts          # /robots.txt
│   ├── sitemap.ts         # /sitemap.xml (SITEMAP_PATHS의 열린 경로(`/`·`/dev-logs`) + 공개 글 /posts/[slug] + 개발 일기 /dev-logs/[id]. `force-dynamic`이고 글·개발 일기 조회는 각각 따로 실패를 처리해 실패한 쪽만 빠진다. `?edit=1` 변형은 넣지 않는다)
│   ├── icon.svg           # 파비콘
│   └── globals.css        # TailwindCSS v4 진입점 + CSS 변수(라이트/다크 테마)
├── config/
│   ├── site.ts            # siteConfig(이름·설명·URL·버전·GitHub URL·weather)와 SITEMAP_PATHS의 단일 출처
│   ├── profile.ts         # profileConfig — 헤더 프로필 기본값(이름·public/default-avatar.svg). siteConfig.profile이 참조
│   └── weather.ts         # weatherConfig — 날씨 조회 지점(서울 도시명·좌표·타임존). 정적 값만 두어 클라이언트 컴포넌트도 가져다 쓴다(siteConfig는 환경 변수에 의존하므로 클라이언트에서 직접 import하지 않는다)
├── components/
│   ├── ui/                # shadcn/ui 컴포넌트 (직접 수정 가능, Prettier 제외)
│   ├── header.tsx         # async 서버 컴포넌트 — 확장형은 서버 시각(20초 경계)·날씨(`getInitialWeather`, 800ms 안에 못 받으면 null → 클라이언트가 조회)를 `skySeed`로 하늘에 넘겨 첫 HTML부터 맞는 시간대 하늘을 그린다(밝은 낮 하늘이 먼저 보이다 바뀌는 현상 방지). getViewer·getProfile(확장형만, `profiles` 실데이터 — 행이 없거나 조회 실패면 null → 기본값 폴백) 조회 후 HeaderView에 전달. 확장형에만 WeatherScene·WeatherInfo·WeatherCredit(날씨 코드)를 넘겨 압축형·error.tsx 번들에 섞이지 않게 한다
│   ├── header-view.tsx    # 표시 전용 헤더(동기, error.tsx 같은 클라이언트에서도 사용). 확장형은 header 1개 안에서 Sky(하늘) 위에 상단 바를 흰 글자(on-sky)로 얹고 아래 슬롯(data-header-slot, 모바일 min-h-[230px]·sm 이상 min-h-[136px] — 로딩·실패에도 높이가 변하지 않게 고정)에 정보 영역을 둔다. 중앙 프로필은 확장형만
│   ├── header-actions.tsx # 우측 버튼: 방문자 [로그인] / 관리자 [작성][프로필][로그아웃](logout 서버 액션 폼). 방문자 HTML에는 관리 버튼이 생성되지 않음
│   ├── profile-badge.tsx  # 헤더 우측 프로필(이미지+이름, 로그인·관리 버튼 오른쪽). 메인 확장형에서만 사용
│   ├── on-sky.ts          # 하늘 위에 얹는 버튼·글자 스타일 상수(ON_SKY_BUTTON·ON_SKY_TEXT)
│   ├── page-shell.tsx     # Header + <main id="main-content"> 형제 구성. 그룹 레이아웃과 404·오류 화면이 공유
│   ├── markdown-content.tsx # 마크다운 본문 렌더(react-markdown + remark-gfm + remark-breaks, 원시 HTML 비허용). Enter 한 번도 줄바꿈(빈 줄은 문단 나누기). 본문 `#`은 h2로 낮추고 node prop은 DOM에 펼치지 않는다. 체크리스트는 글머리 점 없이, 구분선·코드 블록은 겹치는 스타일 없이 그린다
│   ├── post-detail.tsx    # 게시글 상세 읽기 뷰(표시 전용) — [목록으로]·썸네일·제목·날짜·태그 칩·본문. isAdmin일 때만 AdminActions를 그린다
│   ├── dev-log-detail.tsx # 개발 일기 상세 읽기 뷰 — 썸네일은 있을 때만, 표시 전용 태그, GitHub 새 탭 링크
│   ├── dev-log-list-section.tsx # async 서버 컴포넌트 — `/dev-logs` 본문(4개/페이지 그리드 + Pagination basePath="/dev-logs", 관리자만 [게시] — 프로덕션에도 보인다)
│   ├── admin-actions.tsx  # "use client" — 상세 맨 아래 [수정] 링크 + DeleteButton(`showDelete`가 false면 [삭제]를 그리지 않는다 — 게시글 상세는 21-D부터 기본값으로 둘 다 그린다. 개발 일기는 22-U에서 [수정]만 먼저 열 때 이 prop을 쓴다). 삭제 진행 중에는 [수정]도 비활성
│   ├── delete-button.tsx  # "use client" — [삭제] 확인 다이얼로그(ui/dialog 기반, PRD 4.1 문구). deletePost(실연동, Task 021-D)/deleteDevLog(실연동, Task 022-D) 호출 후 토스트·이동
│   ├── leave-dialog.tsx   # "use client" — "저장하지 않고 나갈까요?" 확인 다이얼로그. 프로필·게시글·개발 일기 폼이 공유
│   ├── post-form.tsx / dev-log-form.tsx # "use client" — 작성·수정 폼(Task 013). `post`/`devLog` prop이 있으면 수정 모드(상세가 조회한 값으로 초기화, `cancelHref`·`readQuery`로 읽기 모드 복귀), 없으면 작성. createPost/updatePost는 실연동(`save_post`), createDevLog/updateDevLog는 실연동(`save_dev_log`). 게시글은 slug 자동 제안·변경 경고, 개발 일기는 GitHub URL(null↔빈 입력)
│   ├── editor-form-frame.tsx / editor-fields.tsx # 두 폼의 공통 틀(읽기 뷰와 같은 max-w-5xl 안 max-w-3xl, [취소]·[저장]·LeaveDialog)과 입력 묶음(썸네일·제목·본문·태그, afterTitle/afterTags 슬롯)
│   ├── markdown-editor.tsx # "use client" — [작성]/[미리보기] 탭(ui/tabs) 본문 에디터. 미리보기는 MarkdownContent 재사용. [작성] 탭에서는 lg 이상은 입력 오른쪽 빈 공간(폭 12rem), 좁은 화면은 입력 아래에 작성 도움말 패널을 둔다
│   ├── markdown-help-panel.tsx # "use client" — 노란 포스트잇 모양 작성 도움말(설명 전용, 클릭해도 본문에 삽입되지 않음). lg 이상은 항상 펼침, 좁은 화면은 접이식. 내용은 `lib/markdown-help.ts`의 데이터이며, 렌더러가 실제로 그리는 문법만 넣고(`####` 이하·원시 HTML·수식 등 제외) `markdown-help.test.tsx`가 예시마다 렌더 결과를 검증한다
│   ├── tag-picker.tsx     # "use client" — 선택 칩 + 검색 combobox + [추가](`createTag` 서버 액션 — `add_tag` 실연동, 서버가 기존 태그를 돌려주면 선택 + 토스트). 글당 최대 10개. 후보의 `usageCount`가 0(또는 이번 화면에서 새로 만든 태그)이고 선택되지 않은 태그는 `unused-tag-list.tsx`에 칩으로 나와 [삭제] 확인 다이얼로그 뒤 `deleteTag`로 지운다(최종 판단은 DB 함수, 거부되면 서버 문구 토스트)
│   ├── thumbnail-field.tsx # "use client" — 썸네일(16:9) 로컬 미리보기·선택·제거와 업로드 중·실패 표시. 업로드는 [저장] 시점에 폼이 수행(Task 020)
│   ├── post-card.tsx      # 게시글 카드(Task 009) — 표시 전용, 테두리 없는 카드(썸네일·한 줄 제목·3줄 요약·날짜). 카드 전체가 `/posts/[slug]` 링크이고 buildDetailHref로 현재 tag/page를 쿼리에 전달. 메인의 PostListSection이 배치한다(Task 010)
│   ├── dev-log-card.tsx   # 개발 일기 카드 — 제목 링크를 카드 전체로 확장(stretched link), GitHub 링크는 별도 앵커(z-10)로 중첩 방지, 태그 칩 3개 + "+n". 상세 링크는 page만 전달
│   ├── tag-sidebar.tsx    # 태그 사이드바 — "전체 보기 N" + 태그별 개수, aria-current(태그 이름은 대소문자 무시로 비교). 모바일(sm 미만)은 가로 스크롤 칩, 그 이상은 세로 목록(CSS 반응형)
│   ├── pagination.tsx     # 번호·이전·다음. 첫·마지막 페이지의 이전/다음은 aria-disabled. 페이지가 1개 이하면 렌더하지 않음. `basePath` prop(기본 `/`)으로 `/dev-logs`에서도 사용
│   ├── post-list-section.tsx # async 서버 컴포넌트 — 메인 게시글 영역(TagSidebar + PostCard 목록 + Pagination). 보정된 page를 카드·페이지 번호에 사용. 모바일 1열은 grid-cols-[minmax(0,1fr)] 필수(없으면 태그 칩이 페이지를 가로로 넘치게 함). post-list-empty.tsx는 빈 상태(태그 유무로 문구 분기, [전체 보기])
│   ├── dev-log-section.tsx # async 서버 컴포넌트 — 메인 개발 일기 영역(최신 4개 그리드, 제목 링크(→ /dev-logs), 관리자만 [게시]를 서버에서 렌더링 — 프로덕션에도 보인다)
│   ├── main-skeletons.tsx # 메인 두 영역의 로딩 자리
│   ├── section-error-boundary.tsx # "use client" — 한 영역의 오류를 그 영역 안에서만 처리하고 [다시 시도] 제공(`router.refresh()`로 서버 데이터를 새로 받고 경계를 초기화한다 — 상태만 되돌리면 서버 컴포넌트 오류가 그대로 다시 난다)
│   ├── thumbnail-image.tsx # "use client" — 카드 썸네일(16:9). 없거나 불러오기 실패 시 public/default-thumbnail.svg로 대체. 두 카드가 공유
│   ├── weather-header/    # 날씨·시간 하늘(Task 004 이식, Task 008 통합). WeatherScene(장면 1회 계산·Context·루트 div) + SkyBackground(효과·글자 대비용 어둠 막) + WeatherInfo(시계·날씨) + WeatherCredit(Open-Meteo 출처), WeatherHeader(미리보기용 조합), 훅(use-now·use-weather·use-media-query·use-paused), contrast.ts(WCAG 대비·어둠 막 계산), Open-Meteo 응답 정규화·WMO 분류·장면/효과 계산, 단위 테스트 포함. 확장형 헤더에서만 쓰며 압축형·다른 페이지는 /api/weather를 호출하지 않는다
│   ├── form-field.tsx     # 라벨 + 입력 + 오류 문구 묶음. 오류가 있으면 aria-invalid·aria-describedby로 연결. 로그인·프로필 폼 공용
│   ├── submit-button.tsx  # 제출 버튼 — submitting이면 비활성 + 스피너
│   ├── login-form.tsx     # "use client" — /login 폼 1단계(idle/submitting/error). `authenticate`·`verifyCode`·`resendCode`·`cancelCode` prop(기본값은 서버 액션)이 `LoginStep`(redirect/code/error)을 돌려주며, 새 IP면 `LoginCodeForm`으로 바뀐다. 실패 문구는 서버가 준 것을 그대로 보인다(기본은 통일 문구 하나, 차단은 별도 안내)
│   ├── login-code-form.tsx # "use client" — 새 IP 로그인 2단계: 이메일 인증 코드(8자리) 입력·[코드 다시 받기]·[취소]. 형식이 틀리면 서버를 부르지 않는다
│   ├── profile-form.tsx   # "use client" — /profile/edit 폼. useProfileForm 훅이 dirty·저장·취소를 관리하고, 변경이 있으면 [취소]에서 LeaveDialog로 확인. 저장 시 `saveWithImage`(폴더 `profile`)로 이미지 업로드 → `updateProfile`(실연동, Task 023) → 저장 성공 뒤 이전 이미지 삭제(저장 실패 시 새 이미지만 삭제). profile-avatar-field.tsx는 이미지 미리보기·선택·제거 컨트롤
│   ├── navigation-progress.tsx # "use client" — 내부 링크 클릭 후 주소가 바뀔 때까지(120ms 넘으면) 화면 위쪽에 보이는 얇은 진행 막대. `loading.tsx`를 두지 않으므로(HTTP 404 보장) 동적 페이지 이동의 반응 표시를 맡는다. next/link가 클릭을 먼저 막으므로 `defaultPrevented`는 보지 않는다. 루트 레이아웃에서 Suspense로 감싸 렌더
│   ├── theme-provider.tsx # "use client" — next-themes 래퍼
│   └── theme-toggle.tsx   # "use client" — 다크/라이트 전환 버튼
└── lib/
    ├── data/              # 데이터 접근 계층(Task 005) — 데이터 접근은 이 폴더 안에서만 한다(더미 데이터는 Task 025에서 제거했다). 타입(types.ts)·읽기 함수 8개(`getPosts`·`getPost`·`getTags`·`getTagCounts`·`getTagOptions`는 reads-posts.ts의 실데이터(`getTagOptions`는 작성·수정 폼 전용으로 태그별 연결 수 `usageCount`(초안 글·개발 일기 포함)를 함께 돌려주며 관리자 경로에서만 부른다): `published=true`·created_at/id 내림차순·6개/페이지는 count 후 `clampPage`로 보정, 태그 필터는 대소문자 무시, 표시용 태그 조인은 별칭(`filter:post_tags!inner`)으로 분리, 조회 실패는 예외를 던져 오류 경계가 처리한다("없음"은 null·빈 결과). reads-sitemap.ts의 `getSitemapPosts`·`getSitemapDevLogs`는 쿠키 없는 익명 클라이언트. reads-dev-logs.ts의 `getDevLogs`·`getDevLog`는 `dev_logs`·`dev_log_tags` 실데이터(Task 019): `published` 컬럼이 없어 필터 없이 created_at/id 내림차순·4개/페이지를 count 후 `clampPage`로 보정하고, `getDevLog`는 React `cache`이며 uuid 형식이 아닌 id는 DB를 부르지 않고 null(22P02 오류가 500이 되는 것 방지). `getProfile`·`getViewer`도 reads.ts의 실데이터이며 `getProfile`은 `Profile | null`을 돌려주고 예외를 던지지 않는다)는 `@/lib/data`로, 쓰기 서버 액션 9개(actions.ts, "use server")는 `@/lib/data/actions`로 import(`createTag`(Task 020)·`deleteTag`(Task 025: 관리자 재검증 → id uuid 형식 → `delete_unused_tag` RPC. 지워지지 않았을 때 태그가 남아 있으면 `conflict`("사용 중인 태그는 삭제할 수 없습니다"), 이미 없으면 성공 처리하고 성공 시 `/posts/new`·`/dev-logs/new` 재검증)·`createPost`(Task 021-C: 관리자 재검증 → `postFormSchema` → 썸네일이 `posts/` 경로인지 → `save_post` RPC → `revalidatePath`)·`updatePost`(Task 021-U: 같은 순서에 id uuid 형식 확인과 수정 전 글 조회가 들어가고, 썸네일은 `posts/` 경로이거나 수정 전 값과 같을 때만 허용하며, slug가 바뀌면 이전 slug 경로도 재검증한다. 대상 없음 `P0002`·uuid 아님·조회 결과 없음은 `notFound`)·`deletePost`(Task 021-D: 관리자 재검증 → id uuid 형식 → 삭제 전 slug·썸네일 조회 → `delete().select(id)`로 지우고 0행이면 `notFound`("이미 삭제된 글입니다.") → 목록·상세 재검증 → `removeBucketImage`로 이 버킷 `posts/` 썸네일 정리. DB 삭제 성공이 기준이라 Storage 정리 실패는 로그만 남기고 성공 처리한다)·`createDevLog`(Task 022-C: `save_dev_log` RPC, 썸네일은 `dev-logs/` 경로만)·`updateDevLog`(Task 022-U: 수정 전 썸네일 조회, 썸네일은 `dev-logs/` 경로이거나 수정 전 값과 같을 때만 허용, 목록·상세 재검증)·`deleteDevLog`(Task 022-D: `deletePost`와 같은 순서로 DB 삭제 뒤 `removeBucketImage`로 `dev-logs/` 썸네일 정리, 0행·없음은 `notFound`("이미 삭제된 개발 일기입니다."))·`updateProfile`(Task 023: 관리자 재검증 → 토큰의 본인 id → 수정 전 이미지 조회 → 이미지 주소는 `profile/` 경로이거나 수정 전 값과 같을 때만 허용 → `profiles` upsert → `/` 재검증)만 실구현이다. 더미 액션은 없다)(서버 액션 파일은 async 함수만 export 가능해 re-export 불가). 액션은 `{ok:true,data} | {ok:false,error:{code,message,fieldErrors?}}`를 반환하고 예외를 던지지 않는다
    ├── auth/              # 인증(Task 016·016B) — data 계층과 분리. actions.ts("use server")는 얇은 래퍼: `login`·`verifyLoginCode`·`resendLoginCode`·`cancelLoginCode`·`logout`이며 처리 중 예외는 "지금은 로그인을 처리할 수 없습니다" 결과로 바꾼다. 실제 흐름은 login-flow.ts: ① 차단 IP면 로직 없이 차단 안내 ② 비밀번호 로그인 ③ 허용 목록 확인(밖이면 즉시 signOut) ④ 신뢰 IP면 즉시 로그인(세션을 `admin_verified_sessions`에 승인 기록), 새 IP면 이메일 8자리 코드 단계. 실패(비밀번호·허용 목록·코드 오입력)는 IP별 연속 실패로 합산하고 5회면 차단(수동 해제, 새 차단 시 관리자에게 알림 메일). 모듈: client-ip.ts(IPv4 그대로·IPv6 /64 정규화, `x-forwarded-for` 첫 값 — Vercel 배포 전제), trusted-ip.ts(90일 미사용 만료), challenge.ts(코드 해시 저장·10분·1회용·5회 오입력 폐기·재발송 60초/시간당 5회), ip-attempts.ts(`register_login_failure` RPC), mailer.ts(Resend, 개발은 콘솔)·auth-mails.ts·notify.ts, admins.ts(서비스 키로 허용 목록 조회), login-step.ts(액션 결과→폼 결과). require-admin.ts: `requireAdmin(nextPath)`·`buildLoginHref`, safe-next.ts: `sanitizeNext`, constants.ts: 문구·한도. 관리자 판정은 `getViewer`(reads.ts, React `cache`로 한 요청 안에서 한 번만 실행)가 `getClaims()`(JWKS 비대칭 키로 서명을 로컬 검증 — 프록시도 같은 방식이라 요청마다 Supabase Auth를 왕복하지 않는다) + `is_admin()` RPC 한 번으로 하며, `is_admin()`은 허용 목록이면서 토큰의 `session_id`가 `admin_verified_sessions`에 승인·미만료로 기록된 세션일 때만 true다(비밀번호만 맞은 세션은 관리자가 아니다). 신뢰 IP·차단 해제는 앱 화면 없이 Supabase 대시보드에서 해당 행을 삭제한다(절차·비상 복구는 `docs/admin-auth-operations.md`). `src/lib/supabase/admin.ts`는 서비스 키(`SUPABASE_SERVICE_ROLE_KEY`) 서버 전용 클라이언트(`server-only`)로 위 보안 테이블만 다룬다
    ├── header-profile.ts  # resolveHeaderProfile() — DB 프로필이 null·빈 값이면 siteConfig.profile로 폴백하고, 아바타 주소가 `/`(내부)·`https://`가 아니면 기본 이미지로 대체
    ├── storage/           # Storage 이미지 업로드(Task 020) — 브라우저 → `thumbnails` 버킷 직접 업로드, 서버 액션에는 파일 본문 대신 주소 문자열만 전달. paths.ts(`buildObjectPath` uuid 경로 `posts|dev-logs|profile/{uuid}.{ext}`, `objectPathFromPublicUrl`·`isBucketImageUrl` — 이 버킷의 공개 URL인지 판별, 서버·클라이언트 공용이라 021·022 서버 액션의 이미지 URL 검증에도 재사용), upload.ts(`uploadImage`·`deleteImages` — 예외 대신 결과 객체·로그, 정리 실패는 고아 파일 허용), save-with-image.ts(`saveWithImage` — 업로드 실패 시 저장 중단, 작성은 저장 실패 시 새 객체 삭제, 수정은 저장 성공 후 이전 객체 삭제(이 버킷 주소일 때만)·실패 시 새 객체만 삭제, 저장 호출이 예외면 지우지 않음), remove-server.ts(`removeBucketImage(url, folder)` — 글을 지운 뒤 서버에서 사용자(관리자) 세션으로 이 버킷의 지정 폴더 주소 객체만 지운다. 외부 URL·내부 경로·다른 폴더는 건드리지 않고 실패·예외는 던지지 않고 로그만 남긴다. 개발 일기 삭제(22-D)가 `dev-logs`로 재사용)
    ├── dev-gate.ts        # assertDevOnly() — 개발 전용 경로((dev) 그룹의 /weather-header 미리보기)를 프로덕션에서 notFound()로 닫는 게이트
    ├── use-unsaved-changes.ts # useUnsavedChanges(dirty) — 변경이 있을 때만 beforeunload 등록. use-image-picker.ts — 이미지(프로필·썸네일) 선택·고른 File 보관·로컬 미리보기(objectURL 해제 포함). use-editor-fields.ts — 게시글·개발 일기 폼의 공통 필드·dirty·제출 상태·썸네일 업로드 중/실패 상태·`submitBlocked`. save-form-with-thumbnail.ts — 두 폼이 공유하는 업로드 → 저장 → 정리 헬퍼(업로드 실패 시 저장하지 않고 안내)
    ├── pagination.ts      # PAGE_SIZE(4, 개발 일기)·POST_PAGE_SIZE(6, 게시글)와 clampPage() — 페이지 번호 보정. `@/lib/data`가 두 상수를 re-export. getPageWindow() — Pagination이 쓰는 번호 목록(첫·마지막 + 현재 앞뒤, 빈 구간은 "ellipsis")
    ├── format-date.ts     # formatPostDate() — ISO 날짜를 서울 기준 ko-KR(예: 2026. 10. 20.)로 변환. 카드 2종이 공유
    ├── list-state.ts      # 목록 상태(tag/page) 파싱·보정 parseListState, 쿼리 생성 buildListQuery·buildDetailHref, 상세 [목록으로] 복원 buildBackHref, 상세 [수정] 링크 buildEditHref
    ├── edit-mode.ts       # isEditRequested·isEditMode(관리자 + edit=1일 때만 수정 모드, 비관리자는 읽기 모드)·buildDetailMetadata(edit=1이면 noindex)
    ├── text/excerpt.ts    # extractExcerpt() — 마크다운 기호를 지운 카드용 본문 요약 발췌. text/slug.ts — suggestSlug() 제목에서 slug 후보 생성
    ├── validation/        # Zod 검증(Task 006) — constants.ts(길이·개수·예약어 상수), fields.ts(필드 스키마, normalizeTagName), post.ts·dev-log.ts·profile.ts(폼 스키마, 클라이언트 폼과 서버 액션 공용), errors.ts(zodErrorToFieldErrors: ZodError → ActionError.fieldErrors), login.ts(로그인 폼 스키마), avatar.ts(프로필 이미지 형식·5MB 선검증 validateAvatarFile). 출력 타입은 data/types.ts의 PostInput·DevLogInput·ProfileInput과 같다. 서버 액션(Task 021~023)이 이 스키마로 서버에서 다시 검증한다
    └── utils.ts           # cn() 유틸리티 (clsx + tailwind-merge)
e2e/                       # Playwright E2E 테스트. 관리자 로그인이 필요한 spec은 helpers/admin-session.ts(관리자 ID/PW로 로그인해 세션 쿠키 주입·승인 기록)를 쓰며 로컬 `.env.local`의 `E2E_ADMIN_EMAIL`·`E2E_ADMIN_PASSWORD`·`SUPABASE_SERVICE_ROLE_KEY`가 필요하다(세션을 승인 기록하려면 서비스 키가 필요. E2E 계정 정보는 배포 환경·CI에 두지 않음). `image-upload.spec.ts`는 운영 Supabase에 Storage 객체·`[e2e]` 태그를 만들고 종료 시 서비스 키로 지우는 로컬 전용 spec이다. 오입력·차단 테스트는 `x-forwarded-for`로 가짜 IP(198.51.100.x)를 써서 로컬 IP가 차단되지 않게 한다. 이미 떠 있는 개발 서버는 `E2E_PORT=3000`으로 재사용
supabase/migrations/       # DB 마이그레이션(Task 014) — 원격과 같은 버전 번호의 파일명, 파일마다 되돌림 SQL을 주석으로 기록
```

**DB 구조(Task 014)**: 개발과 운영이 같은 Supabase 프로젝트이므로 마이그레이션은 한 번에 하나씩 적용하고, 적용 전 되돌림 SQL을 파일 주석에 남기며, 파괴적 변경(컬럼·테이블 삭제)은 하지 않는다. 적용할 때마다 보안·성능 어드바이저를 확인한다. 이미 적용한 마이그레이션은 수정하지 않고 새 파일로 보정한다.

- 테이블: `posts`·`tags`·`post_tags`·`dev_logs`·`dev_log_tags`·`profiles`·`admin_allowlist`·`admin_trusted_ips`·`admin_login_challenges`·`admin_ip_attempts`·`admin_verified_sessions`(뒤 4개는 로그인 보안용, Task 016B — RLS만 켜고 정책이 없어 서비스 키 전용, `admin_verified_sessions`는 `auth.sessions`를 참조해 세션이 사라지면 함께 삭제). 신규 테이블은 생성과 같은 마이그레이션에서 RLS를 켠다.
- 권한: 쓰기는 `is_admin()`(security definer, `admin_allowlist` 대조)로 한정하고 SELECT는 공개(`post_tags`는 공개 글 한정). `admin_allowlist`는 정책 없이 클라이언트 접근을 막는다.
- DB 함수: `delete_unused_tag(p_tag_id)`(Task 025: `post_tags`·`dev_log_tags`에 연결이 없을 때만 한 번에 삭제하고 지웠는지 boolean 반환, security invoker·authenticated만. 연결 테이블 FK가 `on delete cascade`라 `tags_delete_admin` 정책만으로 지우면 연결이 끊기므로 태그 행을 `for update`로 잠근 뒤 연결 없음을 확인해 지운다), `add_tag(tag_name)`(대소문자 무시 중복 시 기존 태그 반환, authenticated만), `register_login_failure(p_ip, p_limit)`(IP별 연속 실패를 행 잠금으로 원자적으로 증가, 한도 도달 시 차단 — service_role만), `get_post_tag_counts()`(공개 글 기준 `tag_id`·`tag_name`·`post_count`, 태그명 순). `save_post(p_id, p_slug, p_title, p_content, p_thumbnail_url, p_tag_ids)`(신규·수정 겸용, 글+태그 매핑 한 트랜잭션, security invoker, authenticated만 — Task 021-C. slug 중복 23505·없는 글 P0002·없는 태그 23503)은 만들었고 `save_dev_log`(신규·수정 겸용, 글 대신 개발 일기 — Task 022-C)도 만들었다.
- check 제약: 제목 1~100자, 본문·제목은 공백 문자만으로 구성 불가(정규식 `\S`), `posts.slug`는 소문자·숫자·하이픈이며 `new` 금지, `dev_logs.github_url`은 `https://github.com/` 시작.
- Storage: `thumbnails` 버킷(공개, 5MB, 이미지 4종)에 관리자 전용 정책만 둔다(`posts/`·`dev-logs/`·`profile/` 경로).
- `src/lib/supabase/database.types.ts`는 Supabase 생성 타입이라 Prettier 대상에서 제외된다. 스키마를 바꾸면 재생성한다. 앱의 도메인 타입(`src/lib/data/types.ts`)은 이 타입과 별개로 유지한다.

**개발 전용 게이트와 HTTP 404**: 프로덕션에서 개발 전용 경로를 닫을 때는 `assertDevOnly()`를 Suspense 경계보다 바깥(layout, 또는 `loading.tsx`가 없는 세그먼트의 page 최상단)에서 호출한다. `loading.tsx`나 `<Suspense>` 안에서 `notFound()`를 부르면 화면은 404여도 HTTP 상태 코드가 200이 된다. 그래서 루트 `loading.tsx`는 두지 않고, 로딩 UI는 데이터를 가져오는 세그먼트에만 둔다.

**컴포넌트 기본 원칙**: 레이아웃과 페이지는 기본적으로 Server Component. 상태/이벤트/브라우저 API가 필요할 때만 `"use client"` 추가.

## 스타일링 규칙

테마 색상은 `globals.css`의 `:root` / `.dark` 블록에서 CSS 변수로 정의. Tailwind 클래스(`bg-primary`, `text-muted-foreground` 등)는 이 변수를 참조함. `@theme inline {}` 블록에서 Tailwind ↔ CSS 변수 매핑.

새 shadcn 컴포넌트 추가:

```bash
npx shadcn@latest add <component-name>
```

**주의 (shadcn CLI 4.10 기준)**: 생성된 파일이 `import { cn } from "cn"`으로 출력되고 `cn` npm 패키지를 의존성에 추가한다. 이는 이 프로젝트의 `@/lib/utils`가 아닌 별개의 서드파티 패키지다. 컴포넌트를 추가한 뒤 반드시 다음을 수행할 것.

1. `src/components/ui/`의 `from "cn"`을 `from "@/lib/utils"`로 되돌린다.
2. `npm uninstall cn`으로 잘못 추가된 패키지를 제거한다.
3. 덮어쓰기를 묻는 기존 파일(`button.tsx` 등)은 `n`으로 답하고, 변경됐다면 `git checkout`으로 되돌린다.

## 빠른 내비게이션을 위한 주의사항

클라이언트 측 내비게이션을 즉시 반응하게 하려면 Suspense만으로는 부족 — 라우트 세그먼트에서 `export const instant = true`로 검증을 켜야 하며, `next.config.ts`에서 `cacheComponents`가 활성화되어 있어야 동작함(현재 미활성). 상세 내용은 `node_modules/next/dist/docs/01-app/02-guides/instant-navigation.md`와 `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/02-route-segment-config/instant.md` 참조.
