'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { proposalSchema } from '@/lib/validation'
import { canTransition } from '@/lib/proposal-status'

export type ProposalActionState = { error: string } | null

function parseFormData(formData: FormData) {
  return {
    title: formData.get('title') as string,
    asIs: formData.get('asIs') as string,
    toBe: formData.get('toBe') as string,
    expectedEffect: formData.get('expectedEffect') as string,
    category: (formData.get('category') as string) || '기타',
  }
}

/**
 * Combined action for the new proposal form.
 * Checks `_action` field: 'draft' → saveDraft, 'submit' → createAndSubmit.
 */
export async function newProposalAction(
  prevState: ProposalActionState,
  formData: FormData
): Promise<ProposalActionState> {
  const action = formData.get('_action') as string
  if (action === 'submit') {
    return createAndSubmit(prevState, formData)
  }
  return saveDraft(prevState, formData)
}

/**
 * Combined action for the edit proposal form.
 * Bound to a specific proposal id via .bind(null, id) in the page.
 * Checks `_action` field: 'draft' → save as draft, 'submit' → update then submit.
 */
export async function editProposalCombinedAction(
  id: number,
  prevState: ProposalActionState,
  formData: FormData
): Promise<ProposalActionState> {
  const action = formData.get('_action') as string

  // First update the draft fields
  const user = await requireUser()
  const proposal = await prisma.proposal.findUnique({ where: { id } })
  if (!proposal) return { error: '제안을 찾을 수 없습니다.' }

  if (proposal.proposerId !== user.id && user.role !== 'ADMIN') {
    return { error: '수정할 권한이 없습니다.' }
  }
  if (proposal.status !== 'DRAFT') {
    return { error: '임시저장 상태의 제안만 수정할 수 있습니다.' }
  }

  const raw = parseFormData(formData)
  const parsed = proposalSchema.safeParse(raw)
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? '입력값을 확인하세요.'
    return { error: firstError }
  }

  await prisma.proposal.update({
    where: { id },
    data: {
      title: parsed.data.title,
      asIs: parsed.data.asIs,
      toBe: parsed.data.toBe,
      expectedEffect: parsed.data.expectedEffect,
      category: parsed.data.category,
    },
  })

  revalidatePath('/proposals')
  revalidatePath(`/proposals/${id}`)

  if (action === 'submit') {
    // Submit the proposal after updating
    if (!canTransition('DRAFT', 'SUBMITTED')) {
      redirect(`/proposals/${id}`)
    }
    await prisma.proposal.update({
      where: { id },
      data: { status: 'SUBMITTED', submittedAt: new Date() },
    })
    revalidatePath('/proposals')
    revalidatePath(`/proposals/${id}`)
  }

  redirect(`/proposals/${id}`)
}

export async function saveDraft(
  prevState: ProposalActionState,
  formData: FormData
): Promise<ProposalActionState> {
  const user = await requireUser()

  if (user.role !== 'PROPOSER' && user.role !== 'ADMIN') {
    return { error: '제안을 등록할 권한이 없습니다.' }
  }

  const raw = parseFormData(formData)
  const parsed = proposalSchema.safeParse(raw)

  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? '입력값을 확인하세요.'
    return { error: firstError }
  }

  const proposal = await prisma.proposal.create({
    data: {
      proposerId: user.id,
      title: parsed.data.title,
      asIs: parsed.data.asIs,
      toBe: parsed.data.toBe,
      expectedEffect: parsed.data.expectedEffect,
      category: parsed.data.category,
      status: 'DRAFT',
    },
  })

  revalidatePath('/proposals')
  redirect(`/proposals/${proposal.id}`)
}

export async function updateDraft(
  id: number,
  prevState: ProposalActionState,
  formData: FormData
): Promise<ProposalActionState> {
  const user = await requireUser()

  const proposal = await prisma.proposal.findUnique({ where: { id } })
  if (!proposal) return { error: '제안을 찾을 수 없습니다.' }

  if (proposal.proposerId !== user.id && user.role !== 'ADMIN') {
    return { error: '수정할 권한이 없습니다.' }
  }

  if (proposal.status !== 'DRAFT') {
    return { error: '임시저장 상태의 제안만 수정할 수 있습니다.' }
  }

  const raw = parseFormData(formData)
  const parsed = proposalSchema.safeParse(raw)

  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? '입력값을 확인하세요.'
    return { error: firstError }
  }

  await prisma.proposal.update({
    where: { id },
    data: {
      title: parsed.data.title,
      asIs: parsed.data.asIs,
      toBe: parsed.data.toBe,
      expectedEffect: parsed.data.expectedEffect,
      category: parsed.data.category,
    },
  })

  revalidatePath('/proposals')
  revalidatePath(`/proposals/${id}`)
  redirect(`/proposals/${id}`)
}

export async function submitProposal(id: number): Promise<never> {
  const user = await requireUser()

  const proposal = await prisma.proposal.findUnique({ where: { id } })
  if (!proposal) redirect('/proposals')

  if (proposal.proposerId !== user.id && user.role !== 'ADMIN') {
    redirect('/proposals')
  }

  if (proposal.status !== 'DRAFT' || !canTransition('DRAFT', 'SUBMITTED')) {
    redirect(`/proposals/${id}`)
  }

  await prisma.proposal.update({
    where: { id },
    data: {
      status: 'SUBMITTED',
      submittedAt: new Date(),
    },
  })

  revalidatePath('/proposals')
  revalidatePath(`/proposals/${id}`)
  redirect(`/proposals/${id}`)
}

export async function createAndSubmit(
  prevState: ProposalActionState,
  formData: FormData
): Promise<ProposalActionState> {
  const user = await requireUser()

  if (user.role !== 'PROPOSER' && user.role !== 'ADMIN') {
    return { error: '제안을 등록할 권한이 없습니다.' }
  }

  const raw = parseFormData(formData)
  const parsed = proposalSchema.safeParse(raw)

  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? '입력값을 확인하세요.'
    return { error: firstError }
  }

  const proposal = await prisma.proposal.create({
    data: {
      proposerId: user.id,
      title: parsed.data.title,
      asIs: parsed.data.asIs,
      toBe: parsed.data.toBe,
      expectedEffect: parsed.data.expectedEffect,
      category: parsed.data.category,
      status: 'SUBMITTED',
      submittedAt: new Date(),
    },
  })

  revalidatePath('/proposals')
  redirect(`/proposals/${proposal.id}`)
}
