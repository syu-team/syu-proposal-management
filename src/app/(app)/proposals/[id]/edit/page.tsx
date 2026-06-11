import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProposalForm } from '@/components/proposal-form'
import { editProposalCombinedAction } from '@/actions/proposal'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function EditProposalPage({ params }: PageProps) {
  const { id } = await params
  const proposalId = parseInt(id, 10)

  if (isNaN(proposalId)) notFound()

  const user = await requireUser()

  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
  })

  if (!proposal) notFound()

  if (proposal.proposerId !== user.id && user.role !== 'ADMIN') {
    redirect(`/proposals/${proposalId}`)
  }

  if (proposal.status !== 'DRAFT') {
    redirect(`/proposals/${proposalId}`)
  }

  const action = editProposalCombinedAction.bind(null, proposalId)

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <div className="mb-2">
          <Link href={`/proposals/${proposalId}`} className="text-sm text-gray-500 hover:text-gray-700">
            ← 제안으로 돌아가기
          </Link>
        </div>
        <h1 className="text-xl font-bold text-gray-900">제안 수정</h1>
        <p className="text-sm text-gray-500 mt-1">임시저장된 제안을 수정합니다.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">제안 내용</CardTitle>
        </CardHeader>
        <CardContent>
          <ProposalForm
            formAction={action}
            defaultValues={{
              title: proposal.title,
              category: proposal.category,
              asIs: proposal.asIs,
              toBe: proposal.toBe,
              expectedEffect: proposal.expectedEffect,
            }}
            showDraftButton={true}
            submitLabel="수정 후 제출"
          />
        </CardContent>
      </Card>
    </div>
  )
}
