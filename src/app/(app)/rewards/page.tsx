import Link from 'next/link'
import { requireRole } from '@/lib/rbac'
import { prisma } from '@/lib/db'
import type { RewardStatus } from '@prisma/client'
import { GRADE_LABEL } from '@/lib/proposal-display'
import { approveReward, payReward } from '@/actions/reward'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

// ── 포상 상태 레이블 / 배지 색상 ────────────────────────────────────────────
const REWARD_STATUS_LABEL: Record<RewardStatus, string> = {
  PENDING: '대기중',
  APPROVED: '승인됨',
  PAID: '지급완료',
}

function rewardStatusBadgeClass(status: RewardStatus): string {
  switch (status) {
    case 'PENDING':
      return 'bg-yellow-100 text-yellow-700'
    case 'APPROVED':
      return 'bg-blue-100 text-blue-700'
    case 'PAID':
      return 'bg-green-100 text-green-700'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

type SearchParams = { month?: string }

export default async function RewardsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await requireRole(['ADMIN'])

  const { month } = await searchParams

  // 전체 포상 데이터 한 번에 조회
  const allRewards = await prisma.reward.findMany({
    include: {
      proposal: true,
      user: true,
      department: true,
    },
    orderBy: { createdAt: 'desc' },
  })

  // 월 목록 (distinct)
  const distinctMonths = [...new Set(allRewards.map((r) => r.payMonth))].sort().reverse()

  // 월 필터 적용
  const rewards = month ? allRewards.filter((r) => r.payMonth === month) : allRewards

  // ── 요약 카드 계산 ─────────────────────────────────────────────────────────
  const totalCount = rewards.length
  const totalAmount = rewards.reduce((sum, r) => sum + r.amount, 0)
  const unpaidAmount = rewards
    .filter((r) => r.status !== 'PAID')
    .reduce((sum, r) => sum + r.amount, 0)
  const paidAmount = rewards
    .filter((r) => r.status === 'PAID')
    .reduce((sum, r) => sum + r.amount, 0)

  // ── 개인별 현황 ────────────────────────────────────────────────────────────
  const byUser = new Map<
    number,
    { name: string; employeeNo: string; department: string; count: number; total: number }
  >()
  for (const r of rewards) {
    const entry = byUser.get(r.userId) ?? {
      name: r.user.name,
      employeeNo: r.user.employeeNo,
      department: r.department.name,
      count: 0,
      total: 0,
    }
    entry.count += 1
    entry.total += r.amount
    byUser.set(r.userId, entry)
  }

  // ── 부서별 현황 ────────────────────────────────────────────────────────────
  const byDept = new Map<
    number,
    { name: string; count: number; total: number }
  >()
  for (const r of rewards) {
    const entry = byDept.get(r.departmentId) ?? {
      name: r.department.name,
      count: 0,
      total: 0,
    }
    entry.count += 1
    entry.total += r.amount
    byDept.set(r.departmentId, entry)
  }

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">포상금 관리</h1>
        <p className="text-sm text-gray-500 mt-1">제안 채택자 포상금 지급 현황을 관리합니다.</p>
      </div>

      {/* 월 필터 */}
      <div className="flex flex-wrap gap-2">
        <Link href="/rewards">
          <span
            className={cn(
              'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors',
              !month
                ? 'bg-gray-900 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            )}
          >
            전체
          </span>
        </Link>
        {distinctMonths.map((m) => (
          <Link key={m} href={`/rewards?month=${m}`}>
            <span
              className={cn(
                'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors',
                month === m
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              )}
            >
              {m}
            </span>
          </Link>
        ))}
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-gray-500">총 포상 건수</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-gray-900">{totalCount}건</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-gray-500">총 포상금액</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-gray-900">
              {totalAmount.toLocaleString('ko-KR')}원
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-gray-500">미지급 금액</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-yellow-600">
              {unpaidAmount.toLocaleString('ko-KR')}원
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-gray-500">지급완료 금액</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">
              {paidAmount.toLocaleString('ko-KR')}원
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 개인별 현황 */}
      <div>
        <h2 className="text-base font-semibold text-gray-800 mb-2">개인별 현황</h2>
        <div className="rounded-lg border bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>이름</TableHead>
                <TableHead>사번</TableHead>
                <TableHead>부서</TableHead>
                <TableHead className="text-right">건수</TableHead>
                <TableHead className="text-right">합계금액</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byUser.size === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-sm text-gray-400 py-8">
                    포상 내역이 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                [...byUser.values()].map((u) => (
                  <TableRow key={u.employeeNo}>
                    <TableCell className="text-sm font-medium text-gray-900">{u.name}</TableCell>
                    <TableCell className="text-sm text-gray-500">{u.employeeNo}</TableCell>
                    <TableCell className="text-sm text-gray-700">{u.department}</TableCell>
                    <TableCell className="text-sm text-right">{u.count}건</TableCell>
                    <TableCell className="text-sm text-right font-medium">
                      {u.total.toLocaleString('ko-KR')}원
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* 부서별 현황 */}
      <div>
        <h2 className="text-base font-semibold text-gray-800 mb-2">부서별 현황</h2>
        <div className="rounded-lg border bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>부서명</TableHead>
                <TableHead className="text-right">건수</TableHead>
                <TableHead className="text-right">합계금액</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byDept.size === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-sm text-gray-400 py-8">
                    포상 내역이 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                [...byDept.values()].map((d) => (
                  <TableRow key={d.name}>
                    <TableCell className="text-sm font-medium text-gray-900">{d.name}</TableCell>
                    <TableCell className="text-sm text-right">{d.count}건</TableCell>
                    <TableCell className="text-sm text-right font-medium">
                      {d.total.toLocaleString('ko-KR')}원
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* 포상 상세 */}
      <div>
        <h2 className="text-base font-semibold text-gray-800 mb-2">포상 상세</h2>
        <div className="rounded-lg border bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">지급월</TableHead>
                <TableHead>제안제목</TableHead>
                <TableHead className="w-20">수상자</TableHead>
                <TableHead className="w-24">부서</TableHead>
                <TableHead className="w-16">등급</TableHead>
                <TableHead className="w-28 text-right">금액</TableHead>
                <TableHead className="w-20">상태</TableHead>
                <TableHead className="w-44">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rewards.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-sm text-gray-400 py-10">
                    포상 내역이 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                rewards.map((reward) => (
                  <TableRow key={reward.id}>
                    <TableCell className="text-sm text-gray-500">{reward.payMonth}</TableCell>
                    <TableCell>
                      <Link
                        href={`/proposals/${reward.proposalId}`}
                        className="text-sm font-medium text-blue-600 hover:underline"
                      >
                        {reward.proposal.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-gray-700">{reward.user.name}</TableCell>
                    <TableCell className="text-sm text-gray-700">{reward.department.name}</TableCell>
                    <TableCell className="text-sm text-gray-700">
                      {GRADE_LABEL[reward.grade]}
                    </TableCell>
                    <TableCell className="text-sm text-right font-medium">
                      {reward.amount.toLocaleString('ko-KR')}원
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                          rewardStatusBadgeClass(reward.status)
                        )}
                      >
                        {REWARD_STATUS_LABEL[reward.status]}
                      </span>
                    </TableCell>
                    <TableCell>
                      {reward.status === 'PENDING' && (
                        <form
                          action={async () => {
                            'use server'
                            await approveReward(reward.id)
                          }}
                        >
                          <Button type="submit" size="sm" variant="outline">
                            결재상신
                          </Button>
                        </form>
                      )}
                      {reward.status === 'APPROVED' && (
                        <div className="space-y-1">
                          <form
                            action={async () => {
                              'use server'
                              await payReward(reward.id)
                            }}
                          >
                            <Button type="submit" size="sm" variant="outline">
                              지급
                            </Button>
                          </form>
                          {reward.gwApprovalRef && (
                            <p className="text-xs text-gray-400 break-all">
                              {reward.gwApprovalRef}
                            </p>
                          )}
                        </div>
                      )}
                      {reward.status === 'PAID' && (
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-green-600">지급완료</span>
                          {reward.gwExpenseRef && (
                            <p className="text-xs text-gray-400 break-all">
                              {reward.gwExpenseRef}
                            </p>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
