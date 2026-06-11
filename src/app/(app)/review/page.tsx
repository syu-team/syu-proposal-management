import Link from 'next/link'
import { requireRole } from '@/lib/rbac'
import { prisma } from '@/lib/db'
import { STATUS_LABEL, statusBadgeClass } from '@/lib/proposal-display'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export default async function ReviewListPage() {
  await requireRole(['REVIEWER', 'ADMIN'])

  const proposals = await prisma.proposal.findMany({
    where: {
      status: { in: ['SUBMITTED', 'UNDER_REVIEW'] },
    },
    include: { proposer: true },
    orderBy: { submittedAt: 'asc' },
  })

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">심사 대상 목록</h1>
        <p className="text-sm text-gray-500 mt-1">심사 대기 및 진행 중인 제안 목록입니다.</p>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">번호</TableHead>
              <TableHead>제목</TableHead>
              <TableHead className="w-24">제안자</TableHead>
              <TableHead className="w-24">분류</TableHead>
              <TableHead className="w-24">상태</TableHead>
              <TableHead className="w-32">제출일</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {proposals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">
                  심사 대기 중인 제안이 없습니다.
                </TableCell>
              </TableRow>
            ) : (
              proposals.map((proposal) => (
                <TableRow key={proposal.id} className="hover:bg-gray-50">
                  <TableCell className="text-sm text-gray-500">{proposal.id}</TableCell>
                  <TableCell>
                    <Link
                      href={`/review/${proposal.id}`}
                      className="text-sm font-medium text-blue-600 hover:underline"
                    >
                      {proposal.title}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-gray-700">{proposal.proposer.name}</TableCell>
                  <TableCell className="text-sm text-gray-700">{proposal.category}</TableCell>
                  <TableCell>
                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                        statusBadgeClass(proposal.status)
                      )}
                    >
                      {STATUS_LABEL[proposal.status]}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-gray-500">
                    {proposal.submittedAt
                      ? proposal.submittedAt.toLocaleDateString('ko-KR')
                      : '-'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
