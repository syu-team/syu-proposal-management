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

  // Atomically pre-claim the status transition to prevent double-click races
  const claim = await prisma.reward.updateMany({
    where: { id, status: 'PENDING' },
    data: { status: 'APPROVED' },
  })
  if (claim.count === 0) throw new Error('이미 처리되었거나 대기 상태가 아닌 포상입니다.')

  try {
    const result = await submitApproval({
      id: reward.id,
      userName: reward.user.name,
      amount: reward.amount,
      payMonth: reward.payMonth,
      grade: reward.grade,
    })
    await prisma.reward.update({
      where: { id },
      data: { gwApprovalRef: result.approvalRef },
    })
  } catch (err) {
    // Roll back status so the admin can retry
    await prisma.reward.update({ where: { id }, data: { status: 'PENDING' } })
    throw err
  }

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

  // Atomically pre-claim the status transition to prevent double-click races
  const claim = await prisma.reward.updateMany({
    where: { id, status: 'APPROVED' },
    data: { status: 'PAID' },
  })
  if (claim.count === 0) throw new Error('이미 처리되었거나 승인 상태가 아닌 포상입니다.')

  try {
    const result = await submitExpense({
      id: reward.id,
      userName: reward.user.name,
      amount: reward.amount,
      payMonth: reward.payMonth,
      grade: reward.grade,
    })
    await prisma.reward.update({
      where: { id },
      data: { gwExpenseRef: result.expenseRef },
    })
  } catch (err) {
    // Roll back status so the admin can retry
    await prisma.reward.update({ where: { id }, data: { status: 'APPROVED' } })
    throw err
  }

  revalidatePath('/rewards')
}
