# profile0919-blog

개인 블로그 [www.profile0919.site](https://www.profile0919.site)의 소스 코드입니다. 방문자는 게시글과 개발 일기를 읽고, 관리자 1명만 로그인해 글·개발 일기·프로필을 관리합니다. 메인 헤더에는 서울의 현재 날씨와 시간대를 반영한 하늘이 표시됩니다.

## 기술 스택

| 구분        | 사용 기술                                                             |
| ----------- | --------------------------------------------------------------------- |
| 프레임워크  | Next.js 16 (App Router, Turbopack), React 19                          |
| 언어        | TypeScript 5                                                          |
| 스타일링    | TailwindCSS v4 (`globals.css`의 CSS 변수와 `@theme`로 관리)           |
| UI 컴포넌트 | shadcn/ui (`base-nova` 스타일, `@base-ui/react` 기반), lucide-react   |
| 테마        | next-themes (라이트/다크/시스템)                                      |
| 데이터·인증 | Supabase (Postgres, Auth, Storage), `@supabase/ssr`                   |
| 폼·검증     | Zod (폼 상태는 자체 훅 `use-editor-fields`로 관리)                    |
| 마크다운    | react-markdown, remark-gfm, remark-breaks (원시 HTML은 허용하지 않음) |
| 메일        | Resend (새 IP 로그인 인증 코드, 로그인 차단 알림)                     |
| 날씨        | Open-Meteo (서버의 `/api/weather`에서만 호출, 키 불필요)              |
| 테스트      | Vitest(단위), Playwright(E2E)                                         |
| 배포        | Vercel (main 푸시가 곧 프로덕션 배포)                                 |

## 시작하기

Node.js 24(`.nvmrc`, `package.json`의 `engines`)가 필요합니다.

```bash
npm install
cp .env.example .env.local   # 값을 채웁니다 (아래 "환경 변수" 참고)
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 열어 확인합니다.

## 환경 변수

`.env.example`을 복사해 `.env.local`을 만듭니다. `.env*` 파일은 `.env.example`을 제외하고 Git에 커밋되지 않습니다.

| 변수                                    | 구분      | 설명                                                                                |
| --------------------------------------- | --------- | ----------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                  | 공개      | 사이트 주소(메타데이터·sitemap). 비우면 Vercel 프로덕션 도메인, 그다음 로컬 주소    |
| `NEXT_PUBLIC_SUPABASE_URL`              | 공개      | Supabase 프로젝트 주소                                                              |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`  | 공개      | Supabase 공개(publishable) 키. 접근 제어는 RLS가 담당합니다                         |
| `SUPABASE_SERVICE_ROLE_KEY`             | 서버 전용 | RLS를 우회하는 비밀 키. 로그인 보안 테이블을 다루는 서버 코드만 사용합니다          |
| `RESEND_API_KEY`                        | 서버 전용 | 인증 코드·알림 메일 발송. 개발 환경에서는 없으면 콘솔에 출력, 운영에서는 필수입니다 |
| `AUTH_EMAIL_FROM`                       | 서버 전용 | 발신 주소(선택). 비우면 `onboarding@resend.dev`                                     |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | 로컬 전용 | 관리자 세션이 필요한 E2E용. **배포 환경·CI에는 두지 않습니다**                      |

`NEXT_PUBLIC_` 접두사가 없는 값은 브라우저에 노출되지 않아야 하므로 클라이언트 코드에서 가져오지 않습니다.

## 스크립트

| 명령어                            | 설명                                                  |
| --------------------------------- | ----------------------------------------------------- |
| `npm run dev`                     | 개발 서버 실행                                        |
| `npm run build`                   | 프로덕션 빌드                                         |
| `npm run start`                   | 빌드 결과물 실행                                      |
| `npm run lint` / `lint:fix`       | ESLint 검사 / 자동 수정                               |
| `npm run typecheck`               | 라우트 타입 생성 후 TypeScript 검사                   |
| `npm run format` / `format:check` | Prettier 포맷 적용 / 검사                             |
| `npm run test` / `test:watch`     | Vitest 단위 테스트 (1회 실행 / 감시 모드)             |
| `npm run test:e2e`                | Playwright E2E 테스트 (포트 3100, 개발 서버는 재사용) |
| `npm run check`                   | lint, typecheck, test, build를 순서대로 실행          |

## 폴더 구조

```
src/
├── app/            # App Router. (main)=메인, (site)=그 외 페이지, (dev)=개발 전용, api/weather, sitemap·robots
├── components/     # 화면 컴포넌트 (header, 게시글·개발 일기 카드·폼, weather-header 등)
│   └── ui/         # shadcn/ui 생성 코드 (직접 수정 가능, Prettier 제외)
├── config/         # 사이트·프로필·날씨 설정 (site.ts, profile.ts, weather.ts)
└── lib/
    ├── data/       # 데이터 접근 계층: 읽기 함수와 쓰기 서버 액션 (화면은 여기만 통해 DB에 접근)
    ├── auth/       # 관리자 로그인: 새 IP 이메일 코드, 신뢰 IP, 실패 차단, requireAdmin
    ├── storage/    # 이미지 업로드 (브라우저 → Supabase Storage 직접 업로드)
    ├── supabase/   # Supabase 클라이언트와 생성 타입
    └── validation/ # Zod 스키마 (폼과 서버 액션 공용)
e2e/                # Playwright E2E 테스트
supabase/migrations/ # DB 마이그레이션 (파일마다 되돌림 SQL을 주석으로 기록)
docs/               # PRD, 운영 문서
```

단위 테스트는 대상 파일 옆에 `*.test.ts(x)`로 둡니다. async Server Component는 Vitest가 지원하지 않아 E2E로 검증합니다.

## 동작 개요

- **권한**: 방문자는 읽기만 가능합니다. 쓰기는 `admin_allowlist`에 등록된 관리자이면서 이메일 코드 등으로 승인된 세션일 때만 가능하며, DB의 `is_admin()`과 RLS가 최종 강제합니다. 신규 가입과 익명 로그인은 Supabase에서 꺼져 있습니다.
- **날씨 헤더**: 메인(`/`)의 확장형 헤더에서만 `/api/weather`를 호출합니다. 다른 페이지는 압축형 헤더라 호출하지 않습니다.
- **이미지**: 브라우저가 `thumbnails` 버킷(`posts/`, `dev-logs/`, `profile/`)에 직접 올리고, 서버 액션에는 주소만 전달합니다.

## 테스트

- **단위 테스트**: `npm run test`. Supabase에 연결하지 않습니다.
- **E2E 테스트**: `npm run test:e2e`. CI에서는 DB와 무관한 smoke 위주로 돌고, 실데이터를 읽거나 쓰는 spec은 **로컬 전용**입니다. 로컬 E2E는 운영과 같은 Supabase를 쓰므로 `[e2e]` 접두 데이터를 만들고 종료 시 정리합니다.
- 실데이터를 전제로 한 spec(`main-page`, `post-*`, `dev-log-*` 등)은 DB에 글이 없으면 실패하거나 건너뛸 수 있습니다.

## 배포와 운영

- main 브랜치에 푸시하면 Vercel이 프로덕션에 배포합니다. 푸시 전에 `npm run check`와 `npm run format:check`를 통과시키고, 푸시 후 CI와 Vercel 배포 결과를 확인합니다.
- 롤백은 Vercel의 이전 배포로 되돌리거나(Instant Rollback) `git revert`합니다. DB 변경은 코드 롤백으로 되돌아가지 않습니다.
- DB 마이그레이션은 개발·운영이 같은 Supabase 프로젝트라서 한 번에 하나씩 적용하고, 적용 전에 되돌림 SQL을 파일 주석에 남깁니다.
- 로그인 차단 해제, 신뢰 IP 관리, 키 유출 대응은 [docs/admin-auth-operations.md](docs/admin-auth-operations.md)를 참고하세요.
- 배포 후 점검 절차는 [docs/operations-checklist.md](docs/operations-checklist.md)에 있습니다.

## 의존성 관리

- `next`, `react`, `react-dom`, `eslint-config-next`는 정확한 버전으로 고정하고, 나머지는 `^` 범위를 사용합니다.
- Dependabot이 매주 minor·patch 업데이트를 묶어서 PR로 올립니다.
- CI(`.github/workflows/ci.yml`)는 lint, 포맷, typecheck, 단위 테스트, 빌드, E2E를 검사합니다.

## 외부 데이터 출처

날씨 데이터는 [Open-Meteo.com](https://open-meteo.com/)가 제공하며 CC BY 4.0 라이선스입니다. 메인 헤더 오른쪽 아래에 출처 링크를 표시합니다. 무료 이용은 광고·구독이 없는 비상업 사이트가 조건이므로, 광고나 구독을 붙이려면 먼저 유료 플랜이 필요합니다. 이용 조건은 2026-12-01에 다시 확인했습니다.

## 참고

- 이 프로젝트의 Next.js는 기존 지식과 다른 변경점이 있습니다. 코드를 작성하기 전에 `node_modules/next/dist/docs/`의 해당 문서를 확인하세요.
- Claude Code용 프로젝트 지침은 `CLAUDE.md`와 `AGENTS.md`에 있습니다. `AGENTS.md`의 일부는 `next dev`가 자동으로 갱신하므로 직접 편집하지 않습니다.
