# 제안관리시스템 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 직원 제안의 등록→심사→반영진행→피드백→포상금→진행현황 전 과정을 관리하는 반응형 웹 시스템을 동작하는 풀스택 앱으로 구현한다.

**Architecture:** Next.js(App Router) 단일 코드베이스에서 화면과 서버로직(Server Actions)을 함께 구현. Prisma + PostgreSQL을 데이터 계층으로 두고, `Proposal`을 중앙 허브 엔티티로 상태 전이를 관리. 인증은 쿠키 세션 기반 자체 구현 + 역할 미들웨어.

**Tech Stack:** Next.js 15, TypeScript, Prisma, PostgreSQL, Tailwind CSS, shadcn/ui, Zod, bcrypt, Vitest.

---

## File Structure

```
prisma/schema.prisma            # 데이터 모델 + enum
prisma/seed.ts                  # 부서·계정·샘플 제안 시드
src/lib/db.ts                   # Prisma 클라이언트 싱글톤
src/lib/auth.ts                 # 세션 생성/조회/검증, 비번 해시
src/lib/rbac.ts                 # 역할 가드 헬퍼
src/lib/proposal-status.ts      # 상태 전이 규칙(순수 함수) + 테스트 대상
src/lib/reward.ts               # 등급별 포상금 산정(순수 함수) + 테스트 대상
src/lib/groupware.ts            # G/W 결재·지출결의 mock 인터페이스
src/lib/validation.ts           # Zod 스키마 모음
src/middleware.ts               # 보호 라우트 접근 제어
src/app/(auth)/login/page.tsx   # 로그인
src/app/(app)/layout.tsx        # 인증 후 공통 레이아웃(사이드바/헤더)
src/app/(app)/dashboard/page.tsx
src/app/(app)/proposals/new/page.tsx        # 제안등록
src/app/(app)/proposals/page.tsx            # 제안 목록/진행현황
src/app/(app)/proposals/[id]/page.tsx       # 제안 상세
src/app/(app)/review/page.tsx               # 심사 대상 목록
src/app/(app)/review/[id]/page.tsx          # 심사등록
src/app/(app)/implementation/[id]/page.tsx  # 반영진행 등록 + 피드백
src/app/(app)/rewards/page.tsx              # 포상금 관리
src/app/(app)/status/page.tsx               # 진행현황 조회(모바일 요약)
src/actions/*.ts                # 도메인별 Server Actions
src/components/ui/*              # shadcn 컴포넌트
tests/*.test.ts                 # Vitest 단위 테스트
```

---

## Task 1: 프로젝트 스캐폴딩 & 도구 설정

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `src/app/globals.css`, `src/app/layout.tsx`, `.env`, `vitest.config.ts`

- [ ] **Step 1:** `npx create-next-app@latest . --typescript --tailwind --app --src-dir --no-import-alias --use-npm --yes` (빈 디렉터리 충돌 시 docs/files는 보존)
- [ ] **Step 2:** 의존성 추가: `npm i @prisma/client zod bcryptjs && npm i -D prisma @types/bcryptjs vitest @vitejs/plugin-react tsx`
- [ ] **Step 3:** shadcn 초기화: `npx shadcn@latest init -d` 후 `npx shadcn@latest add button input textarea select table card badge dialog label form sonner`
- [ ] **Step 4:** `.env`에 `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/proposal?schema=public"`, `SESSION_SECRET="dev-secret-change-me"` 작성
- [ ] **Step 5:** `vitest.config.ts` 작성(node 환경), `package.json`에 `"test":"vitest run"`, `"db:seed":"tsx prisma/seed.ts"` 스크립트 추가
- [ ] **Step 6:** `npm run build`가 통과하는지 확인 후 commit `chore: scaffold Next.js + tooling`

---

## Task 2: 데이터 모델 (Prisma)

**Files:** Create `prisma/schema.prisma`, `src/lib/db.ts`

- [ ] **Step 1:** `schema.prisma` 작성:

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum Role { PROPOSER REVIEWER ADMIN }
enum ProposalStatus { DRAFT SUBMITTED UNDER_REVIEW ADOPTED REJECTED IN_PROGRESS COMPLETED }
enum Decision { ADOPTED REJECTED }
enum Grade { S A B C }
enum RewardStatus { PENDING APPROVED PAID }

model Department {
  id        Int        @id @default(autoincrement())
  name      String     @unique
  users     User[]
  rewards   Reward[]
}
model User {
  id           Int      @id @default(autoincrement())
  employeeNo   String   @unique
  name         String
  email        String   @unique
  passwordHash String
  role         Role     @default(PROPOSER)
  departmentId Int
  department   Department @relation(fields: [departmentId], references: [id])
  proposals    Proposal[] @relation("proposer")
  reviews      Review[]
  rewards      Reward[]
  createdAt    DateTime @default(now())
}
model Proposal {
  id             Int       @id @default(autoincrement())
  proposerId     Int
  proposer       User      @relation("proposer", fields: [proposerId], references: [id])
  title          String
  asIs           String    // 현황
  toBe           String    // 개선안
  expectedEffect String    // 기대효과
  category       String    @default("기타")
  status         ProposalStatus @default(DRAFT)
  review         Review?
  implementation Implementation?
  reward         Reward?
  createdAt      DateTime  @default(now())
  submittedAt    DateTime?
  updatedAt      DateTime  @updatedAt
}
model Review {
  id         Int      @id @default(autoincrement())
  proposalId Int      @unique
  proposal   Proposal @relation(fields: [proposalId], references: [id])
  reviewerId Int
  reviewer   User     @relation(fields: [reviewerId], references: [id])
  decision   Decision
  grade      Grade?
  reason     String
  reviewedAt DateTime @default(now())
}
model Implementation {
  id           Int      @id @default(autoincrement())
  proposalId   Int      @unique
  proposal     Proposal @relation(fields: [proposalId], references: [id])
  progressNote String   @default("")
  feedback     String   @default("")  // 개선효과
  startedAt    DateTime @default(now())
  completedAt  DateTime?
}
model Reward {
  id            Int      @id @default(autoincrement())
  proposalId    Int      @unique
  proposal      Proposal @relation(fields: [proposalId], references: [id])
  userId        Int
  user          User     @relation(fields: [userId], references: [id])
  departmentId  Int
  department    Department @relation(fields: [departmentId], references: [id])
  grade         Grade
  amount        Int
  payMonth      String   // 'YYYY-MM'
  status        RewardStatus @default(PENDING)
  gwApprovalRef String?
  gwExpenseRef  String?
  createdAt     DateTime @default(now())
}
```

- [ ] **Step 2:** `src/lib/db.ts` — Prisma 싱글톤(개발 핫리로드 대응).
- [ ] **Step 3:** Postgres 기동 확인 후 `npx prisma migrate dev --name init` 실행 (Postgres 미가동 시 Task 0로 docker `postgres:16` 컨테이너 기동).
- [ ] **Step 4:** commit `feat: prisma schema + db client`.

---

## Task 3: 순수 도메인 로직 (TDD) — 상태 전이 & 포상금

**Files:** Create `src/lib/proposal-status.ts`, `src/lib/reward.ts`, `tests/proposal-status.test.ts`, `tests/reward.test.ts`

- [ ] **Step 1: 실패 테스트(상태 전이)** `tests/proposal-status.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { canTransition, ALLOWED } from '../src/lib/proposal-status'
describe('canTransition', () => {
  it('DRAFT→SUBMITTED 허용', () => expect(canTransition('DRAFT','SUBMITTED')).toBe(true))
  it('SUBMITTED→ADOPTED 직접전이 금지(심사중 경유)', () => expect(canTransition('SUBMITTED','ADOPTED')).toBe(false))
  it('ADOPTED→IN_PROGRESS 허용', () => expect(canTransition('ADOPTED','IN_PROGRESS')).toBe(true))
  it('REJECTED는 종료상태', () => expect(canTransition('REJECTED','IN_PROGRESS')).toBe(false))
})
```

- [ ] **Step 2:** 실패 확인 `npm test -- proposal-status`.
- [ ] **Step 3: 구현** `src/lib/proposal-status.ts`:

```ts
import type { ProposalStatus } from '@prisma/client'
export const ALLOWED: Record<ProposalStatus, ProposalStatus[]> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['ADOPTED','REJECTED'],
  ADOPTED: ['IN_PROGRESS'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
}
export function canTransition(from: ProposalStatus, to: ProposalStatus): boolean {
  return ALLOWED[from]?.includes(to) ?? false
}
```

- [ ] **Step 4:** 통과 확인.
- [ ] **Step 5: 실패 테스트(포상금)** `tests/reward.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { rewardAmount } from '../src/lib/reward'
describe('rewardAmount', () => {
  it('S=300000', () => expect(rewardAmount('S')).toBe(300000))
  it('A=200000', () => expect(rewardAmount('A')).toBe(200000))
  it('B=100000', () => expect(rewardAmount('B')).toBe(100000))
  it('C=50000', () => expect(rewardAmount('C')).toBe(50000))
})
```

- [ ] **Step 6:** 실패 확인 → **구현** `src/lib/reward.ts`:

```ts
import type { Grade } from '@prisma/client'
export const REWARD_TABLE: Record<Grade, number> = { S:300000, A:200000, B:100000, C:50000 }
export function rewardAmount(grade: Grade): number { return REWARD_TABLE[grade] }
export function currentPayMonth(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
}
```

- [ ] **Step 7:** 전체 테스트 통과 확인 후 commit `feat: domain rules (status transitions, reward calc) with tests`.

---

## Task 4: 인증 & 역할 (Auth)

**Files:** Create `src/lib/auth.ts`, `src/lib/rbac.ts`, `src/lib/validation.ts`, `src/middleware.ts`, `src/actions/auth.ts`, `src/app/(auth)/login/page.tsx`

- [ ] **Step 1:** `src/lib/auth.ts` — bcrypt 해시/검증, 쿠키 세션. 세션은 서명된 JSON 쿠키(`userId`,`role`)를 `cookies()`로 저장. `getSession()`, `createSession(user)`, `destroySession()`, `requireUser()`(없으면 /login redirect) 제공.
- [ ] **Step 2:** `src/lib/rbac.ts` — `requireRole(roles: Role[])` 헬퍼(권한 없으면 403/redirect).
- [ ] **Step 3:** `src/lib/validation.ts` — `loginSchema`, `proposalSchema`(title,asIs,toBe,expectedEffect,category), `reviewSchema`(decision,grade?,reason), `implementationSchema`(progressNote,feedback,complete:boolean).
- [ ] **Step 4:** `src/actions/auth.ts` — `login(formData)`: zod 검증 → 사용자 조회 → bcrypt 비교 → 세션 생성 → redirect('/dashboard'). `logout()`.
- [ ] **Step 5:** `src/middleware.ts` — `/(app)` 경로 미인증 시 `/login`으로 redirect.
- [ ] **Step 6:** `login/page.tsx` — 사번/비밀번호 폼(shadcn). 시드 계정 안내 문구 포함.
- [ ] **Step 7:** `npm run build` 통과 후 commit `feat: auth + rbac + login`.

---

## Task 5: 시드 데이터

**Files:** Create `prisma/seed.ts`

- [ ] **Step 1:** 부서 2개(경영지원, 생산), 계정 3개(`admin`/`reviewer`/`proposer`, 비번 `pass1234`, bcrypt 해시), 샘플 제안 3건(상태: DRAFT, SUBMITTED, COMPLETED+Reward) 생성.
- [ ] **Step 2:** `npm run db:seed` 실행하여 적재 확인.
- [ ] **Step 3:** commit `feat: seed data`.

---

## Task 6: 제안등록 + 목록/상세 (제안자 흐름)

**Files:** Create `src/actions/proposal.ts`, `src/app/(app)/layout.tsx`, `dashboard/page.tsx`, `proposals/new/page.tsx`, `proposals/page.tsx`, `proposals/[id]/page.tsx`

- [ ] **Step 1:** `src/actions/proposal.ts` — `saveDraft(formData)`, `submitProposal(formData|id)`(상태 DRAFT→SUBMITTED, `canTransition` 사용, submittedAt 설정), zod 검증.
- [ ] **Step 2:** `(app)/layout.tsx` — `requireUser()`, 역할별 사이드바(제안등록/심사/반영진행/포상금/진행현황 표시 제어) + 로그아웃.
- [ ] **Step 3:** `dashboard/page.tsx` — 역할별 요약 카드(내 제안 수, 심사 대기 수, 이번달 포상 등).
- [ ] **Step 4:** `proposals/new/page.tsx` — 제목/현황/개선안/기대효과/분류 폼, [임시저장][제출] 두 버튼.
- [ ] **Step 5:** `proposals/page.tsx` — 상태 필터 + 테이블(제목/상태 badge/등록일). 제안자는 본인 것만, 관리자/심사자는 전체.
- [ ] **Step 6:** `proposals/[id]/page.tsx` — 상세 + 심사/반영/포상 결과 표시. 본인 DRAFT는 수정/제출 가능.
- [ ] **Step 7:** 빌드 통과 후 commit `feat: proposal create/list/detail`.

---

## Task 7: 심사 (심사자 흐름)

**Files:** Create `src/actions/review.ts`, `review/page.tsx`, `review/[id]/page.tsx`

- [ ] **Step 1:** `src/actions/review.ts` — `startReview(id)`(SUBMITTED→UNDER_REVIEW), `submitReview(id, formData)`: zod 검증, decision=ADOPTED면 grade 필수→Review 생성+상태 ADOPTED, REJECTED면 grade null+상태 REJECTED. `canTransition` 가드. `requireRole(['REVIEWER','ADMIN'])`.
- [ ] **Step 2:** `review/page.tsx` — 심사 대상(SUBMITTED/UNDER_REVIEW) 목록.
- [ ] **Step 3:** `review/[id]/page.tsx` — 제안 정보 조회 + 채택/미채택 선택, 채택 시 등급(S/A/B/C) select, 사유 textarea, 저장.
- [ ] **Step 4:** 빌드 통과 후 commit `feat: review flow`.

---

## Task 8: 반영진행 + 피드백 + 포상금 자동생성

**Files:** Create `src/actions/implementation.ts`, `implementation/[id]/page.tsx`

- [ ] **Step 1:** `src/actions/implementation.ts` — `startImplementation(id)`(ADOPTED→IN_PROGRESS, Implementation 생성), `saveProgress(id, formData)`(진행메모/피드백 갱신), `completeImplementation(id, formData)`: IN_PROGRESS→COMPLETED, completedAt 설정, **Reward 자동 생성**(`rewardAmount(grade)`, `currentPayMonth()`, status PENDING). `requireRole(['REVIEWER','ADMIN'])`.
- [ ] **Step 2:** `implementation/[id]/page.tsx` — 진행메모 + 개선효과 FEEDBACK 입력, [저장][반영완료] 버튼.
- [ ] **Step 3:** 빌드 통과 후 commit `feat: implementation + feedback + auto reward`.

---

## Task 9: 포상금 관리 + G/W mock

**Files:** Create `src/lib/groupware.ts`, `src/actions/reward.ts`, `rewards/page.tsx`

- [ ] **Step 1:** `src/lib/groupware.ts` — `submitApproval(reward)`/`submitExpense(reward)` mock(가짜 ref 문자열 반환, 짧은 지연).
- [ ] **Step 2:** `src/actions/reward.ts` — `approveReward(id)`(G/W 결재상신→gwApprovalRef 저장, PENDING→APPROVED), `payReward(id)`(G/W 지출결의→gwExpenseRef, APPROVED→PAID). `requireRole(['ADMIN'])`.
- [ ] **Step 3:** `rewards/page.tsx` — 월별/등급별 목록, 개인·부서별 합계, [결재상신][지급] 버튼, status badge.
- [ ] **Step 4:** 빌드 통과 후 commit `feat: reward management + groupware mock`.

---

## Task 10: 진행현황 조회 (모바일 요약) + 마감 검증

**Files:** Create `status/page.tsx`; modify globals/layout for 반응형 점검

- [ ] **Step 1:** `status/page.tsx` — 전체 제안의 상태별 집계(제안/심사중/심사완료/등급) 카드 + 모바일 친화 리스트뷰.
- [ ] **Step 2:** 반응형 점검: 사이드바 모바일 햄버거, 테이블 가로 스크롤/카드 전환.
- [ ] **Step 3:** 전체 흐름 수동 검증: 시드 계정으로 제안→심사(채택,A)→반영완료→포상 결재/지급→진행현황 확인.
- [ ] **Step 4:** `npm test` + `npm run build` + `npm run lint` 통과 확인.
- [ ] **Step 5:** README에 실행법(Postgres 기동, migrate, seed, dev) 작성 후 commit `feat: status board + responsive + docs`.

---

## Self-Review 결과

- **Spec coverage:** 1.제안등록(T6), 2.심사(T7), 3.채택/미채택(T7), 4.반영(T8), 5.피드백(T8), 6.포상금(T8 자동생성·T9 지급), 7.진행현황(T10), 인증·역할(T4), G/W mock(T9), 데이터모델(T2), 도메인규칙(T3) — 전 항목 매핑됨.
- **Placeholder scan:** 핵심 로직/스키마는 리터럴 코드 제공. UI 태스크는 파일·동작·역할가드를 명시(반복 보일러플레이트는 sub-agent가 패턴 적용).
- **Type consistency:** enum/필드명(asIs,toBe,expectedEffect,payMonth,gwApprovalRef 등)·함수명(canTransition,rewardAmount,currentPayMonth,submitApproval,submitExpense)·상태전이 표 전 태스크 일관.
