'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/rbac'
import { prisma } from '@/lib/db'
import { implementationSchema } from '@/lib/validation'
import { canTransition } from '@/lib/proposal-status'
import { rewardAmount, currentPayMonth } from '@/lib/reward'

export type ImplementationActionState = { error: string } | null

export async function startImplementation(id: number): Promise<void> {
  await requireRole(['REVIEWER', 'ADMIN'])

  const proposal = await prisma.proposal.findUnique({
    where: { id },
    include: { review: true },
  })
  if (!proposal) return
  if (proposal.status !== 'ADOPTED') return
  if (!canTransition('ADOPTED', 'IN_PROGRESS')) return

  await prisma.$transaction(async (tx) => {
    await tx.implementation.upsert({
      where: { proposalId: id },
      create: { proposalId: id },
      update: {},
    })
    await tx.proposal.update({
      where: { id },
      data: { status: 'IN_PROGRESS' },
    })
  })

  revalidatePath(`/proposals/${id}`)
  revalidatePath('/implementation')
  revalidatePath('/proposals')
}

export async function saveProgress(
  id: number,
  prevState: ImplementationActionState,
  formData: FormData
): Promise<ImplementationActionState> {
  await requireRole(['REVIEWER', 'ADMIN'])

  const raw = {
    progressNote: (formData.get('progressNote') as string) ?? '',
    feedback: (formData.get('feedback') as string) ?? '',
    complete: formData.get('complete') === 'true',
  }

  const parsed = implementationSchema.safeParse(raw)
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? '입력값을 확인하세요.'
    return { error: firstError }
  }

  const { progressNote, feedback, complete } = parsed.data

  const proposal = await prisma.proposal.findUnique({
    where: { id },
    include: {
      review: true,
      implementation: true,
      reward: true,
    },
  })

  if (!proposal) return { error: '제안을 찾을 수 없습니다.' }

  if (proposal.status !== 'IN_PROGRESS' && proposal.status !== 'ADOPTED') {
    return { error: '반영진행 가능한 상태가 아닙니다.' }
  }

  if (complete && !canTransition('IN_PROGRESS', 'COMPLETED')) {
    return { error: '완료 상태로 전환할 수 없습니다.' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Auto-start if still ADOPTED
      if (proposal.status === 'ADOPTED') {
        await tx.implementation.upsert({
          where: { proposalId: id },
          create: { proposalId: id },
          update: {},
        })
        await tx.proposal.update({
          where: { id },
          data: { status: 'IN_PROGRESS' },
        })
      }

      // Update implementation notes
      await tx.implementation.update({
        where: { proposalId: id },
        data: {
          progressNote,
          feedback,
          ...(complete ? { completedAt: new Date() } : {}),
        },
      })

      if (complete) {
        // Transition to COMPLETED
        await tx.proposal.update({
          where: { id },
          data: { status: 'COMPLETED' },
        })

        // Create reward if not already exists — re-read inside tx to avoid TOCTOU
        const grade = proposal.review?.grade
        const existingReward = await tx.reward.findUnique({ where: { proposalId: id } })
        if (grade && !existingReward) {
          await tx.reward.create({
            data: {
              proposalId: id,
              userId: proposal.proposerId,
              departmentId: (
                await tx.user.findUniqueOrThrow({
                  where: { id: proposal.proposerId },
                  select: { departmentId: true },
                })
              ).departmentId,
              grade,
              amount: rewardAmount(grade),
              payMonth: currentPayMonth(),
              status: 'PENDING',
            },
          })
        }
      }
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.'
    return { error: message }
  }

  revalidatePath(`/proposals/${id}`)
  revalidatePath('/implementation')
  revalidatePath('/proposals')

  redirect(`/proposals/${id}`)
}
