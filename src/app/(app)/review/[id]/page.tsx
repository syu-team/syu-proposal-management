import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireRole } from '@/lib/rbac'
import { prisma } from '@/lib/db'
import { STATUS_LABEL, statusBadgeClass, GRADE_LABEL } from '@/lib/proposal-display'
import { submitReview } from '@/actions/review'
import { ReviewForm } from '@/components/review-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function ReviewDetailPage({ params }: PageProps) {
  const { id } = await params
  const proposalId = parseInt(id, 10)

  if (isNaN(proposalId)) notFound()

  await requireRole(['REVIEWER', 'ADMIN'])

  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: {
      proposer: true,
      review: { include: { reviewer: true } },
    },
  })

  if (!proposal) notFound()

  // If review already exists or status is past review stage, show read-only
  const alreadyReviewed =
    !!proposal.review ||
    (proposal.status !== 'SUBMITTED' && proposal.status !== 'UNDER_REVIEW')

  // Bind the server action to this proposal id
  const boundAction = submitReview.bind(null, proposalId)

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Link href="/review" className="text-sm text-gray-500 hover:text-gray-700">
              ← 심사 목록으로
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
            {proposal.submittedAt && (
              <span>제출일: {proposal.submittedAt.toLocaleDateString('ko-KR')}</span>
            )}
          </div>
        </div>
      </div>

      {/* Proposal content — read-only */}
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

      {/* Already reviewed — show read-only result */}
      {alreadyReviewed && proposal.review && (
        <>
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

          <div>
            <Link href={`/proposals/${proposal.id}`}>
              <Button variant="outline" size="sm">
                제안 상세로 이동
              </Button>
            </Link>
          </div>
        </>
      )}

      {/* Already decided but no review record (edge case) */}
      {alreadyReviewed && !proposal.review && (
        <div className="rounded-md bg-yellow-50 p-4 text-sm text-yellow-800">
          이 제안은 심사가 완료되었거나 심사 대상이 아닙니다.
          <div className="mt-3">
            <Link href={`/proposals/${proposal.id}`}>
              <Button variant="outline" size="sm">
                제안 상세로 이동
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Review form — shown only when reviewable */}
      {!alreadyReviewed && (
        <Card>
          <CardHeader>
            <CardTitle>심사등록</CardTitle>
          </CardHeader>
          <CardContent>
            <ReviewForm formAction={boundAction} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
