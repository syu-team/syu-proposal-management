/**
 * Integration tests: full proposal lifecycle against the real embedded PostgreSQL.
 *
 * Run with:  npm run test:integration
 * Prerequisites: embedded Postgres must be running and migrated/seeded.
 *   node scripts/pg.mjs start &
 *   npx prisma migrate reset --force
 *   npm run test:integration
 *
 * Mocks: next/cache, next/navigation, next/headers — the actions are otherwise
 * exercised against real DB rows.
 */

// ── 0. Env setup BEFORE any imports that read SESSION_SECRET ──────────────────
process.env.SESSION_SECRET = process.env.SESSION_SECRET ?? 'dev-secret-change-me'
process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:55432/postgres'

// ── 1. next/cache mock ────────────────────────────────────────────────────────
import { vi, describe, it, expect, beforeAll } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}))

// ── 2. next/navigation mock — redirect throws a sentinel ─────────────────────
let lastRedirectUrl: string | null = null

class RedirectSentinel extends Error {
  url: string
  constructor(url: string) {
    super('REDIRECT')
    this.url = url
    this.name = 'RedirectSentinel'
  }
}

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    lastRedirectUrl = url
    throw new RedirectSentinel(url)
  }),
}))

// ── 3. next/headers mock — in-memory cookie store ────────────────────────────
const cookieMap = new Map<string, string>()

const cookieStore = {
  get(name: string) {
    const value = cookieMap.get(name)
    return value !== undefined ? { name, value } : undefined
  },
  set(name: string, value: string, _opts?: unknown) {
    cookieMap.set(name, value)
  },
  delete(name: string) {
    cookieMap.delete(name)
  },
}

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => cookieStore),
}))

// ── 4. Now import the real modules (after mocks are registered) ───────────────
import { createSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { currentPayMonth } from '@/lib/reward'

// Server actions
import { saveDraft } from '@/actions/proposal'
import { submitProposal } from '@/actions/proposal'
import { submitReview, startReview } from '@/actions/review'
import { startImplementation, saveProgress } from '@/actions/implementation'
import { approveReward, payReward } from '@/actions/reward'

// ── helpers ──────────────────────────────────────────────────────────────────

/** Catch the RedirectSentinel thrown by `redirect()`. Returns the URL or null. */
async function catchRedirect(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn()
    return null
  } catch (err) {
    if (err instanceof RedirectSentinel) return err.url
    throw err
  }
}

/** Build a FormData from a plain object. */
function fd(fields: Record<string, string>): FormData {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  return form
}

/** Log in as a specific user: replaces the cookie session. */
async function loginAs(userId: number, role: 'PROPOSER' | 'REVIEWER' | 'ADMIN') {
  cookieMap.clear()
  await createSession({ id: userId, role })
}

// ── test suite ────────────────────────────────────────────────────────────────

describe('Full proposal lifecycle (integration)', () => {
  let proposerUser: { id: number; departmentId: number }
  let reviewerUser: { id: number }
  let adminUser: { id: number }

  let proposalId: number
  let rewardId: number

  // ── beforeAll: ensure seeded users exist ───────────────────────────────────
  beforeAll(async () => {
    const proposer = await prisma.user.findUnique({ where: { employeeNo: 'proposer' } })
    const reviewer = await prisma.user.findUnique({ where: { employeeNo: 'reviewer' } })
    const admin = await prisma.user.findUnique({ where: { employeeNo: 'admin' } })

    if (!proposer || !reviewer || !admin) {
      throw new Error(
        'Seed users not found. Run: npx prisma migrate reset --force  before running integration tests.'
      )
    }

    proposerUser = { id: proposer.id, departmentId: proposer.departmentId }
    reviewerUser = { id: reviewer.id }
    adminUser = { id: admin.id }
  })

  // ── Step 1: Create draft ───────────────────────────────────────────────────
  it('step 1 — proposer creates a draft', async () => {
    await loginAs(proposerUser.id, 'PROPOSER')

    const url = await catchRedirect(() =>
      saveDraft(null, fd({
        title: 'Integration test proposal',
        asIs: 'Current state needs improvement',
        toBe: 'Improved future state',
        expectedEffect: 'Better outcomes',
        category: '기타',
      }))
    )

    // The redirect URL is /proposals/<id>
    expect(url).toMatch(/^\/proposals\/\d+$/)
    proposalId = parseInt(url!.split('/').pop()!, 10)
    expect(proposalId).toBeGreaterThan(0)

    const proposal = await prisma.proposal.findUnique({ where: { id: proposalId } })
    expect(proposal).not.toBeNull()
    expect(proposal!.status).toBe('DRAFT')
    expect(proposal!.proposerId).toBe(proposerUser.id)
    expect(proposal!.title).toBe('Integration test proposal')
  })

  // ── Step 2: Submit proposal ────────────────────────────────────────────────
  it('step 2 — proposer submits the draft', async () => {
    await loginAs(proposerUser.id, 'PROPOSER')

    const url = await catchRedirect(() => submitProposal(proposalId))
    expect(url).toBe(`/proposals/${proposalId}`)

    const proposal = await prisma.proposal.findUnique({ where: { id: proposalId } })
    expect(proposal!.status).toBe('SUBMITTED')
    expect(proposal!.submittedAt).not.toBeNull()
  })

  // ── Step 3: Reviewer submits review — ADOPTED grade A ─────────────────────
  it('step 3 — reviewer submits ADOPTED review with grade A', async () => {
    await loginAs(reviewerUser.id, 'REVIEWER')

    const result = await catchRedirect(() =>
      submitReview(proposalId, null, fd({
        decision: 'ADOPTED',
        grade: 'A',
        reason: '실현 가능성이 높고 기대 효과가 명확합니다.',
      }))
    )
    // If submitReview redirects, it means it succeeded; if it returns error obj it won't redirect
    expect(result).toBe(`/proposals/${proposalId}`)

    const proposal = await prisma.proposal.findUnique({ where: { id: proposalId } })
    expect(proposal!.status).toBe('ADOPTED')

    const review = await prisma.review.findUnique({ where: { proposalId } })
    expect(review).not.toBeNull()
    expect(review!.decision).toBe('ADOPTED')
    expect(review!.grade).toBe('A')
    expect(review!.reviewerId).toBe(reviewerUser.id)
  })

  // ── Step 4: Duplicate review is rejected ──────────────────────────────────
  it('step 4 — duplicate review on same proposal is rejected', async () => {
    await loginAs(reviewerUser.id, 'REVIEWER')

    // Proposal is now ADOPTED — submitReview checks status: must be SUBMITTED or UNDER_REVIEW
    // So the error should be "심사 가능한 상태가 아닙니다."
    // But let's also verify the unique review guard works: temporarily put proposal back
    // to UNDER_REVIEW state to hit the duplicate check path.
    await prisma.proposal.update({ where: { id: proposalId }, data: { status: 'UNDER_REVIEW' } })

    let errorResult: { error: string } | null = null
    try {
      const r = await submitReview(proposalId, null, fd({
        decision: 'ADOPTED',
        grade: 'B',
        reason: '두 번째 심사 시도',
      }))
      errorResult = r as { error: string } | null
    } catch (err) {
      if (err instanceof RedirectSentinel) {
        // Should NOT have redirected — that would mean it succeeded
        throw new Error(`Expected duplicate review rejection but got redirect to ${err.url}`)
      }
      throw err
    }

    expect(errorResult).not.toBeNull()
    expect(errorResult!.error).toBe('이미 심사 완료된 제안입니다.')

    // Restore status to ADOPTED for subsequent steps
    await prisma.proposal.update({ where: { id: proposalId }, data: { status: 'ADOPTED' } })
  })

  // ── Step 5: Start implementation ──────────────────────────────────────────
  it('step 5 — reviewer starts implementation', async () => {
    await loginAs(reviewerUser.id, 'REVIEWER')

    // startImplementation does NOT redirect — it's a plain async void
    await startImplementation(proposalId)

    const proposal = await prisma.proposal.findUnique({ where: { id: proposalId } })
    expect(proposal!.status).toBe('IN_PROGRESS')

    const impl = await prisma.implementation.findUnique({ where: { proposalId } })
    expect(impl).not.toBeNull()
  })

  // ── Step 6: Save progress + complete → Reward auto-created ────────────────
  it('step 6 — reviewer completes implementation; reward auto-created', async () => {
    await loginAs(reviewerUser.id, 'REVIEWER')

    const url = await catchRedirect(() =>
      saveProgress(proposalId, null, fd({
        progressNote: '반영 작업 완료',
        feedback: '효과 확인됨',
        complete: 'true',
      }))
    )
    expect(url).toBe(`/proposals/${proposalId}`)

    const proposal = await prisma.proposal.findUnique({ where: { id: proposalId } })
    expect(proposal!.status).toBe('COMPLETED')

    const impl = await prisma.implementation.findUnique({ where: { proposalId } })
    expect(impl!.completedAt).not.toBeNull()
    expect(impl!.progressNote).toBe('반영 작업 완료')
    expect(impl!.feedback).toBe('효과 확인됨')

    const reward = await prisma.reward.findUnique({ where: { proposalId } })
    expect(reward).not.toBeNull()
    expect(reward!.grade).toBe('A')
    expect(reward!.amount).toBe(200000)
    expect(reward!.payMonth).toBe(currentPayMonth())
    expect(reward!.status).toBe('PENDING')
    expect(reward!.userId).toBe(proposerUser.id)
    expect(reward!.departmentId).toBe(proposerUser.departmentId)

    rewardId = reward!.id
  })

  // ── Step 7: Admin approves reward (결재상신) ───────────────────────────────
  it('step 7 — admin approves reward (결재상신)', async () => {
    await loginAs(adminUser.id, 'ADMIN')

    // approveReward does NOT redirect; it throws on error
    await approveReward(rewardId)

    const reward = await prisma.reward.findUnique({ where: { id: rewardId } })
    expect(reward!.status).toBe('APPROVED')
    expect(reward!.gwApprovalRef).toBeTruthy()
    expect(reward!.gwApprovalRef).toMatch(/^GW-APPR-/)
  })

  // ── Step 8: Admin pays reward (지급처리) ──────────────────────────────────
  it('step 8 — admin pays reward (지급처리)', async () => {
    await loginAs(adminUser.id, 'ADMIN')

    await payReward(rewardId)

    const reward = await prisma.reward.findUnique({ where: { id: rewardId } })
    expect(reward!.status).toBe('PAID')
    expect(reward!.gwExpenseRef).toBeTruthy()
    expect(reward!.gwExpenseRef).toMatch(/^GW-EXP-/)
  })

  // ── Step 9: Auth guard — proposer cannot call reviewer/admin actions ───────
  it('step 9 — proposer is rejected by requireRole guard on reviewer action', async () => {
    await loginAs(proposerUser.id, 'PROPOSER')

    // submitReview calls requireRole(['REVIEWER', 'ADMIN']) which calls redirect('/dashboard')
    const redirectUrl = await catchRedirect(() =>
      submitReview(proposalId, null, fd({
        decision: 'ADOPTED',
        grade: 'A',
        reason: '불법 시도',
      }))
    )
    // Should have redirected (rejected), NOT returned a review result
    expect(redirectUrl).toBe('/dashboard')

    // approveReward calls requireRole(['ADMIN'])
    const redirectUrl2 = await catchRedirect(() => approveReward(rewardId))
    expect(redirectUrl2).toBe('/dashboard')
  })
})
