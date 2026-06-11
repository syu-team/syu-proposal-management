import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireRole } from '@/lib/rbac'
import { prisma } from '@/lib/db'
import { STATUS_LABEL, statusBadgeClass, GRADE_LABEL } from '@/lib/proposal-display'
import { startImplementation, saveProgress } from '@/actions/implementation'
import { ImplementationForm } from '@/components/implementation-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function ImplementationDetailPage({ params }: PageProps) {
  const { id } = await params
  const proposalId = parseInt(id, 10)

  if (isNaN(proposalId)) notFound()

  await requireRole(['REVIEWER', 'ADMIN'])

  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: {
      proposer: { include: { department: true } },
      review: true,
      implementation: true,
      reward: true,
    },
  })

  if (!proposal) notFound()

  const validStatuses = ['ADOPTED', 'IN_PROGRESS', 'COMPLETED'] as const
  type ValidStatus = (typeof validStatuses)[number]
  const isValidStatus = (validStatuses as readonly string[]).includes(proposal.status)

  if (!isValidStatus) {
    return (
      <div className="max-w-3xl space-y-4">
        <div className="rounded-md bg-yellow-50 p-4 text-sm text-yellow-800">
          반영진행 대상이 아닙니다.
        </div>
        <Link href={`/proposals/${proposalId}`}>
          <Button variant="outline" size="sm">
            ← 제안 상세로 이동
          </Button>
        </Link>
      </div>
    )
  }

  const status = proposal.status as ValidStatus
  const isCompleted = status === 'COMPLETED'
  const isAdopted = status === 'ADOPTED'

  const boundSaveProgress = saveProgress.bind(null, proposalId)
  const boundStartImplementation = startImplementation.bind(null, proposalId)

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Link href={`/proposals/${proposalId}`} className="text-sm text-gray-500 hover:text-gray-700">
              ← 제안 상세로
            </Link>
          </div>
          <h1 className="text-xl font-bold text-gray-900 break-words">{proposal.title}</h1>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-gray-500">
            <span
              className={cn(
                'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                statusBadgeClass(proposal.status)
              )}
            >
              {STATUS_LABEL[proposal.status]}
            </span>
            <span>제안자: {proposal.proposer.name}</span>
            {proposal.review?.grade && (
              <span>채택등급: {GRADE_LABEL[proposal.review.grade]}</span>
            )}
          </div>
        </div>
      </div>

      {/* Proposal summary (read-only) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm text-gray-500">현황 (As-Is)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-900 whitespace-pre-wrap">{proposal.asIs}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm text-gray-500">개선안 (To-Be)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-900 whitespace-pre-wrap">{proposal.toBe}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm text-gray-500">기대효과</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-900 whitespace-pre-wrap">{proposal.expectedEffect}</p>
        </CardContent>
      </Card>

      {/* Start implementation button (ADOPTED state only) */}
      {isAdopted && (
        <div className="rounded-md bg-green-50 p-4 space-y-3">
          <p className="text-sm text-green-800 font-medium">
            이 제안은 채택되어 반영을 시작할 수 있습니다.
          </p>
          <form action={boundStartImplementation}>
            <Button type="submit" size="sm">
              반영 시작
            </Button>
          </form>
          <p className="text-xs text-gray-500">
            또는 아래 폼에서 저장하면 자동으로 반영진행 상태로 전환됩니다.
          </p>
        </div>
      )}

      {/* Implementation form */}
      <Card>
        <CardHeader>
          <CardTitle>반영진행 등록</CardTitle>
        </CardHeader>
        <CardContent>
          <ImplementationForm
            proposalId={proposalId}
            formAction={boundSaveProgress}
            implementation={
              proposal.implementation
                ? {
                    progressNote: proposal.implementation.progressNote,
                    feedback: proposal.implementation.feedback,
                    completedAt: proposal.implementation.completedAt,
                  }
                : null
            }
            reward={
              proposal.reward
                ? {
                    grade: proposal.reward.grade,
                    amount: proposal.reward.amount,
                    payMonth: proposal.reward.payMonth,
                    status: proposal.reward.status,
                  }
                : null
            }
            isCompleted={isCompleted}
          />
        </CardContent>
      </Card>
    </div>
  )
}
