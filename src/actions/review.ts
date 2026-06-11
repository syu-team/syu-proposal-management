'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/rbac'
import { prisma } from '@/lib/db'
import { reviewSchema } from '@/lib/validation'
import { canTransition } from '@/lib/proposal-status'

export type ReviewActionState = { error: string } | null

export async function startReview(id: number): Promise<void> {
  await requireRole(['REVIEWER', 'ADMIN'])

  const proposal = await prisma.proposal.findUnique({ where: { id } })
  if (!proposal) return

  if (proposal.status === 'SUBMITTED' && canTransition('SUBMITTED', 'UNDER_REVIEW')) {
    await prisma.proposal.update({
      where: { id },
      data: { status: 'UNDER_REVIEW' },
    })
    revalidatePath('/review')
    revalidatePath('/proposals')
    revalidatePath(`/proposals/${id}`)
  }
  // idempotent: if already UNDER_REVIEW, do nothing
}

export async function submitReview(
  id: number,
  prevState: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  const user = await requireRole(['REVIEWER', 'ADMIN'])

  const raw = {
    decision: formData.get('decision') as string,
    grade: (formData.get('grade') as string) || undefined,
    reason: formData.get('reason') as string,
  }

  // Normalize: empty string grade → undefined
  const normalized = {
    ...raw,
    grade: raw.grade && raw.grade.trim() !== '' ? raw.grade : undefined,
  }

  const parsed = reviewSchema.safeParse(normalized)
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? '입력값을 확인하세요.'
    return { error: firstError }
  }

  const { decision, grade, reason } = parsed.data

  const proposal = await prisma.proposal.findUnique({ where: { id } })
  if (!proposal) return { error: '제안을 찾을 수 없습니다.' }

  if (proposal.status !== 'SUBMITTED' && proposal.status !== 'UNDER_REVIEW') {
    return { error: '심사 가능한 상태가 아닙니다.' }
  }

  // Check duplicate review
  const existing = await prisma.review.findUnique({ where: { proposalId: id } })
  if (existing) {
    return { error: '이미 심사 완료된 제안입니다.' }
  }

  const target = decision === 'ADOPTED' ? 'ADOPTED' : 'REJECTED'

  if (!canTransition('UNDER_REVIEW', target)) {
    return { error: '상태 전환이 불가능합니다.' }
  }

  await prisma.$transaction(async (tx) => {
    // If still SUBMITTED, move to UNDER_REVIEW first
    if (proposal.status === 'SUBMITTED') {
      await tx.proposal.update({
        where: { id },
        data: { status: 'UNDER_REVIEW' },
      })
    }

    // Create review record
    await tx.review.create({
      data: {
        proposalId: id,
        reviewerId: user.id,
        decision,
        grade: decision === 'ADOPTED' ? (grade ?? null) : null,
        reason,
      },
    })

    // Update proposal to final status
    await tx.proposal.update({
      where: { id },
      data: { status: target },
    })
  })

  revalidatePath('/review')
  revalidatePath('/proposals')
  revalidatePath(`/proposals/${id}`)
  redirect(`/proposals/${id}`)
}
