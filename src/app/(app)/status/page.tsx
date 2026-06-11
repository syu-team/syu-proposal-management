import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { STATUS_LABEL, statusBadgeClass, GRADE_LABEL } from '@/lib/proposal-display'
import type { Grade } from '@prisma/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export default async function StatusPage() {
  const user = await requireUser()

  const baseWhere = user.role === 'PROPOSER' ? { proposerId: user.id } : {}

  // Fetch all proposals with review data
  const proposals = await prisma.proposal.findMany({
    where: baseWhere,
    include: {
      proposer: true,
      review: true,
    },
    orderBy: { createdAt: 'desc' },
  })

  // Summary counts
  const totalProposals = proposals.length
  const underReviewCount = proposals.filter((p) =>
    ['SUBMITTED', 'UNDER_REVIEW'].includes(p.status)
  ).length
  const completedReviewCount = proposals.filter((p) =>
    ['ADOPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED'].includes(p.status)
  ).length

  // Grade breakdown (COMPLETED/ADOPTED proposals that have a grade)
  const gradeBreakdown: Record<Grade, number> = { S: 0, A: 0, B: 0, C: 0 }
  for (const p of proposals) {
    if (
      ['ADOPTED', 'IN_PROGRESS', 'COMPLETED'].includes(p.status) &&
      p.review?.grade
    ) {
      gradeBreakdown[p.review.grade] += 1
    }
  }
  const hasGrades = Object.values(gradeBreakdown).some((v) => v > 0)

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">진행현황</h1>
        <p className="text-sm text-gray-500 mt-1">
          {user.role === 'PROPOSER' ? '내 제안의 진행 현황입니다.' : '전체 제안의 진행 현황입니다.'}
        </p>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-gray-500">제안</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold text-gray-900">{totalProposals}건</p>
            <p className="text-xs text-gray-400 mt-1">전체</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-gray-500">심사중</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold text-yellow-600">{underReviewCount}건</p>
            <p className="text-xs text-gray-400 mt-1">제출·심사중</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-gray-500">심사완료</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold text-teal-600">{completedReviewCount}건</p>
            <p className="text-xs text-gray-400 mt-1">채택·미채택·반영</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-gray-500">등급조회</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {hasGrades ? (
              <div className="flex flex-wrap gap-1 mt-1">
                {(['S', 'A', 'B', 'C'] as Grade[]).map((g) =>
                  gradeBreakdown[g] > 0 ? (
                    <span
                      key={g}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700"
                    >
                      {g}
                      <span className="font-normal text-blue-500">{gradeBreakdown[g]}</span>
                    </span>
                  ) : null
                )}
              </div>
            ) : (
              <p className="text-2xl font-bold text-gray-400">-</p>
            )}
            <p className="text-xs text-gray-400 mt-1">등급별 채택</p>
          </CardContent>
        </Card>
      </div>

      {/* 제안 목록 (모바일 카드) */}
      <div>
        <h2 className="text-base font-semibold text-gray-800 mb-3">제안 목록</h2>

        {proposals.length === 0 ? (
          <div className="rounded-lg border bg-white p-10 text-center text-sm text-gray-400">
            표시할 제안이 없습니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {proposals.map((proposal) => (
              <div
                key={proposal.id}
                className="rounded-lg border bg-white p-4 hover:shadow-sm transition-shadow"
              >
                {/* 제목 + 상태 */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <Link
                    href={`/proposals/${proposal.id}`}
                    className="text-sm font-medium text-blue-600 hover:underline line-clamp-2 leading-snug flex-1"
                  >
                    {proposal.title}
                  </Link>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center px-2 py-0.5 rounded-full text-xs font-medium',
                      statusBadgeClass(proposal.status)
                    )}
                  >
                    {STATUS_LABEL[proposal.status]}
                  </span>
                </div>

                {/* 제안자 / 등급 / 등록일 */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                  <span>제안자: {proposal.proposer.name}</span>
                  {proposal.review?.grade && (
                    <span className="font-semibold text-blue-600">
                      {GRADE_LABEL[proposal.review.grade]}
                    </span>
                  )}
                  <span className="ml-auto">
                    {proposal.createdAt.toLocaleDateString('ko-KR')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
