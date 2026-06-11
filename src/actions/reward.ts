'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/rbac'
import { prisma } from '@/lib/db'
import { submitApproval, submitExpense } from '@/lib/groupware'

/**
 * 결재 상신 — PENDING → APPROVED
 * 그룹웨어 결재를 상신하고 gwApprovalRef를 저장합니다.
 */
export async function approveReward(id: number): Promise<void> {
  await requireRole(['ADMIN'])

  const reward = await prisma.reward.findUnique({
    where: { id },
    include: { user: true },
  })

  if (!reward) throw new Error('포상 내역을 찾을 수 없습니다.')
  if (reward.status !== 'PENDING') {
    throw new Error('대기 중인 포상만 결재 상신할 수 있습니다.')
  }

  const result = await submitApproval({
    id: reward.id,
    userName: reward.user.name,
    amount: reward.amount,
    payMonth: reward.payMonth,
    grade: reward.grade,
  })

  await prisma.reward.update({
    where: { id },
    data: {
      status: 'APPROVED',
      gwApprovalRef: result.approvalRef,
    },
  })

  revalidatePath('/rewards')
}

/**
 * 지급 처리 — APPROVED → PAID
 * 그룹웨어 지출결의를 상신하고 gwExpenseRef를 저장합니다.
 */
export async function payReward(id: number): Promise<void> {
  await requireRole(['ADMIN'])

  const reward = await prisma.reward.findUnique({
    where: { id },
    include: { user: true },
  })

  if (!reward) throw new Error('포상 내역을 찾을 수 없습니다.')
  if (reward.status !== 'APPROVED') {
    throw new Error('승인된 포상만 지급 처리할 수 있습니다.')
  }

  const result = await submitExpense({
    id: reward.id,
    userName: reward.user.name,
    amount: reward.amount,
    payMonth: reward.payMonth,
    grade: reward.grade,
  })

  await prisma.reward.update({
    where: { id },
    data: {
      status: 'PAID',
      gwExpenseRef: result.expenseRef,
    },
  })

  revalidatePath('/rewards')
}
