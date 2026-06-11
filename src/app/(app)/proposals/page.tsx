import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import type { ProposalStatus } from '@prisma/client'
import { STATUS_LABEL, statusBadgeClass } from '@/lib/proposal-display'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

const ALL_STATUSES: ProposalStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'ADOPTED',
  'REJECTED',
  'IN_PROGRESS',
  'COMPLETED',
]

type SearchParams = { status?: string }

export default async function ProposalsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const user = await requireUser()
  const { status } = await searchParams

  const statusFilter =
    status && ALL_STATUSES.includes(status as ProposalStatus)
      ? (status as ProposalStatus)
      : undefined

  const where = {
    ...(user.role === 'PROPOSER' ? { proposerId: user.id } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
  }

  const proposals = await prisma.proposal.findMany({
    where,
    include: { proposer: true },
    orderBy: { createdAt: 'desc' },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">제안 목록</h1>
          <p className="text-sm text-gray-500 mt-1">
            {user.role === 'PROPOSER' ? '내 제안 목록입니다.' : '전체 제안 목록입니다.'}
          </p>
        </div>
        {(user.role === 'PROPOSER' || user.role === 'ADMIN') && (
          <Link href="/proposals/new">
            <Button size="sm">제안 등록</Button>
          </Link>
        )}
      </div>

      {/* Status filter */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Link href="/proposals">
          <span
            className={cn(
              'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors',
              !statusFilter
                ? 'bg-gray-900 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            )}
          >
            전체
          </span>
        </Link>
        {ALL_STATUSES.map((s) => (
          <Link key={s} href={`/proposals?status=${s}`}>
            <span
              className={cn(
                'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors',
                statusFilter === s
                  ? 'bg-gray-900 text-white'
                  : `${statusBadgeClass(s)} hover:opacity-80`
              )}
            >
              {STATUS_LABEL[s]}
            </span>
          </Link>
        ))}
      </div>

      <div className="rounded-lg border bg-white overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">번호</TableHead>
              <TableHead>제목</TableHead>
              <TableHead className="w-24">제안자</TableHead>
              <TableHead className="w-24">분류</TableHead>
              <TableHead className="w-24">상태</TableHead>
              <TableHead className="w-32">등록일</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {proposals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-gray-400 py-10">
                  제안이 없습니다.
                </TableCell>
              </TableRow>
            ) : (
              proposals.map((proposal) => (
                <TableRow key={proposal.id} className="hover:bg-gray-50">
                  <TableCell className="text-sm text-gray-500">{proposal.id}</TableCell>
                  <TableCell>
                    <Link
                      href={`/proposals/${proposal.id}`}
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
                    {proposal.createdAt.toLocaleDateString('ko-KR')}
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
