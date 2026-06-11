import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { STATUS_LABEL, statusBadgeClass, GRADE_LABEL } from '@/lib/proposal-display'
import { submitProposal } from '@/actions/proposal'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function ProposalDetailPage({ params }: PageProps) {
  const { id } = await params
  const proposalId = parseInt(id, 10)

  if (isNaN(proposalId)) notFound()

  const user = await requireUser()

  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: {
      proposer: true,
      review: { include: { reviewer: true } },
      implementation: true,
      reward: true,
    },
  })

  if (!proposal) notFound()

  const isOwner = proposal.proposerId === user.id
  const canView =
    isOwner || user.role === 'REVIEWER' || user.role === 'ADMIN'

  if (!canView) {
    redirect('/proposals')
  }

  const submitAction = submitProposal.bind(null, proposal.id)

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Link href="/proposals" className="text-sm text-gray-500 hover:text-gray-700">
              ← 목록으로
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
            <span>분류: {proposal.category}</span>
            <span>제안자: {proposal.proposer.name}</span>
            <span>등록일: {proposal.createdAt.toLocaleDateString('ko-KR')}</span>
            {proposal.submittedAt && (
              <span>제출일: {proposal.submittedAt.toLocaleDateString('ko-KR')}</span>
            )}
          </div>
        </div>
      </div>

      {/* Draft owner actions */}
      {proposal.status === 'DRAFT' && isOwner && (
        <div className="flex gap-3">
          <Link href={`/proposals/${proposal.id}/edit`}>
            <Button variant="outline" size="sm">
              수정
            </Button>
          </Link>
          <form action={submitAction}>
            <Button type="submit" size="sm">
              제출
            </Button>
          </form>
        </div>
      )}

      {/* Reviewer/Admin actions */}
      {(user.role === 'REVIEWER' || user.role === 'ADMIN') && (
        <>
          {(proposal.status === 'SUBMITTED' || proposal.status === 'UNDER_REVIEW') && (
            <div>
              <Link href={`/review/${proposal.id}`}>
                <Button size="sm">심사하기</Button>
              </Link>
            </div>
          )}
          {(proposal.status === 'ADOPTED' || proposal.status === 'IN_PROGRESS') && (
            <div>
              <Link href={`/implementation/${proposal.id}`}>
                <Button size="sm" variant="outline">
                  반영진행
                </Button>
              </Link>
            </div>
          )}
        </>
      )}

      {/* Content sections */}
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

      {/* Review result */}
      {proposal.review && (
        <Card>
          <CardHeader>
            <CardTitle>심사 결과</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-gray-500">결정</dt>
              <dd className="font-medium">
                <span
                  className={cn(
                    'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                    proposal.review.decision === 'ADOPTED'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  )}
                >
                  {proposal.review.decision === 'ADOPTED' ? '채택' : '미채택'}
                </span>
              </dd>
              {proposal.review.grade && (
                <>
                  <dt className="text-gray-500">등급</dt>
                  <dd className="font-medium">{GRADE_LABEL[proposal.review.grade]}</dd>
                </>
              )}
              <dt className="text-gray-500">심사 의견</dt>
              <dd className="text-gray-900">{proposal.review.reason}</dd>
              <dt className="text-gray-500">심사자</dt>
              <dd className="text-gray-900">{proposal.review.reviewer.name}</dd>
              <dt className="text-gray-500">심사일</dt>
              <dd className="text-gray-900">
                {proposal.review.reviewedAt.toLocaleDateString('ko-KR')}
              </dd>
            </dl>
          </CardContent>
        </Card>
      )}

      {/* Implementation */}
      {proposal.implementation && (
        <Card>
          <CardHeader>
            <CardTitle>반영진행 현황</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-gray-500">진행메모</dt>
              <dd className="text-gray-900 whitespace-pre-wrap">
                {proposal.implementation.progressNote || '-'}
              </dd>
              <dt className="text-gray-500">개선효과 피드백</dt>
              <dd className="text-gray-900 whitespace-pre-wrap">
                {proposal.implementation.feedback || '-'}
              </dd>
              <dt className="text-gray-500">시작일</dt>
              <dd className="text-gray-900">
                {proposal.implementation.startedAt.toLocaleDateString('ko-KR')}
              </dd>
              {proposal.implementation.completedAt && (
                <>
                  <dt className="text-gray-500">완료일</dt>
                  <dd className="text-gray-900">
                    {proposal.implementation.completedAt.toLocaleDateString('ko-KR')}
                  </dd>
                </>
              )}
            </dl>
          </CardContent>
        </Card>
      )}

      {/* Reward */}
      {proposal.reward && (
        <Card>
          <CardHeader>
            <CardTitle>포상</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-gray-500">등급</dt>
              <dd className="font-medium">{GRADE_LABEL[proposal.reward.grade]}</dd>
              <dt className="text-gray-500">금액</dt>
              <dd className="font-medium">
                {proposal.reward.amount.toLocaleString('ko-KR')}원
              </dd>
              <dt className="text-gray-500">지급월</dt>
              <dd className="text-gray-900">{proposal.reward.payMonth}</dd>
              <dt className="text-gray-500">상태</dt>
              <dd>
                <span
                  className={cn(
                    'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                    proposal.reward.status === 'PAID'
                      ? 'bg-green-100 text-green-700'
                      : proposal.reward.status === 'APPROVED'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-yellow-100 text-yellow-700'
                  )}
                >
                  {proposal.reward.status === 'PAID'
                    ? '지급완료'
                    : proposal.reward.status === 'APPROVED'
                      ? '승인됨'
                      : '대기중'}
                </span>
              </dd>
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
