import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { currentPayMonth, rewardAmount } from '@/lib/reward'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

async function ProposerDashboard({ userId }: { userId: number }) {
  const [myProposals, underReview, adopted, myRewards] = await Promise.all([
    prisma.proposal.count({ where: { proposerId: userId } }),
    prisma.proposal.count({ where: { proposerId: userId, status: 'UNDER_REVIEW' } }),
    prisma.proposal.count({ where: { proposerId: userId, status: 'ADOPTED' } }),
    prisma.reward.aggregate({
      where: { userId, payMonth: currentPayMonth() },
      _sum: { amount: true },
    }),
  ])

  const monthlyAmount = myRewards._sum.amount ?? 0

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="내 제안 수"
        value={myProposals}
        href="/proposals"
      />
      <StatCard
        title="심사 중"
        value={underReview}
        href="/proposals"
      />
      <StatCard
        title="채택됨"
        value={adopted}
        href="/proposals"
      />
      <StatCard
        title="이번달 포상금"
        value={`${monthlyAmount.toLocaleString()}원`}
        href="/proposals"
      />
    </div>
  )
}

async function ReviewerDashboard({ userId }: { userId: number }) {
  const [pending, reviewed] = await Promise.all([
    prisma.proposal.count({ where: { status: 'SUBMITTED' } }),
    prisma.review.count({ where: { reviewerId: userId } }),
  ])

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="심사 대기"
        value={pending}
        href="/review"
      />
      <StatCard
        title="내가 심사한 수"
        value={reviewed}
        href="/review"
      />
    </div>
  )
}

async function AdminDashboard() {
  const payMonth = currentPayMonth()

  const [total, unpaid, monthlyRewards] = await Promise.all([
    prisma.proposal.count(),
    prisma.reward.count({ where: { status: { in: ['PENDING', 'APPROVED'] } } }),
    prisma.reward.aggregate({
      where: { payMonth },
      _sum: { amount: true },
    }),
  ])

  const monthlyAmount = monthlyRewards._sum.amount ?? 0

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="전체 제안 수"
        value={total}
        href="/proposals"
      />
      <StatCard
        title="미지급 포상"
        value={unpaid}
        href="/rewards"
      />
      <StatCard
        title="이번달 포상금 합계"
        value={`${monthlyAmount.toLocaleString()}원`}
        href="/rewards"
      />
    </div>
  )
}

function StatCard({
  title,
  value,
  href,
}: {
  title: string
  value: number | string
  href: string
}) {
  return (
    <Link href={href}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-gray-500">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-gray-900">{value}</div>
        </CardContent>
      </Card>
    </Link>
  )
}

export default async function DashboardPage() {
  const user = await requireUser()

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">대시보드</h1>
        <p className="text-sm text-gray-500 mt-1">
          안녕하세요, {user.name}님
        </p>
      </div>

      {user.role === 'PROPOSER' && <ProposerDashboard userId={user.id} />}
      {user.role === 'REVIEWER' && <ReviewerDashboard userId={user.id} />}
      {user.role === 'ADMIN' && <AdminDashboard />}
    </div>
  )
}
