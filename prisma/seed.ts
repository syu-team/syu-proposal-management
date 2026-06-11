import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:55432/postgres'
const adapter = new PrismaPg({ connectionString })
const prisma = new PrismaClient({ adapter })

async function main() {
  const passwordHash = await bcrypt.hash('pass1234', 10)

  // Create departments
  const deptMgmt = await prisma.department.upsert({
    where: { name: '경영지원' },
    update: {},
    create: { name: '경영지원' },
  })

  const deptProd = await prisma.department.upsert({
    where: { name: '생산' },
    update: {},
    create: { name: '생산' },
  })

  // Create users
  const adminUser = await prisma.user.upsert({
    where: { employeeNo: 'admin' },
    update: {},
    create: {
      employeeNo: 'admin',
      name: '관리자',
      email: 'admin@syu.ai.kr',
      passwordHash,
      role: 'ADMIN',
      departmentId: deptMgmt.id,
    },
  })

  const reviewerUser = await prisma.user.upsert({
    where: { employeeNo: 'reviewer' },
    update: {},
    create: {
      employeeNo: 'reviewer',
      name: '심사자',
      email: 'reviewer@syu.ai.kr',
      passwordHash,
      role: 'REVIEWER',
      departmentId: deptMgmt.id,
    },
  })

  const proposerUser = await prisma.user.upsert({
    where: { employeeNo: 'proposer' },
    update: {},
    create: {
      employeeNo: 'proposer',
      name: '제안자',
      email: 'proposer@syu.ai.kr',
      passwordHash,
      role: 'PROPOSER',
      departmentId: deptProd.id,
    },
  })

  // Proposal 1: DRAFT
  await prisma.proposal.upsert({
    where: { id: 1 },
    update: {},
    create: {
      proposerId: proposerUser.id,
      title: '회의실 예약 시스템 개선',
      asIs: '현재 회의실 예약은 수기로 관리되어 중복 예약 및 누락이 발생하고 있음',
      toBe: '온라인 예약 시스템 도입으로 실시간 예약 현황을 확인하고 중복 예약을 방지함',
      expectedEffect: '회의실 이용 효율 30% 향상 및 관리 업무 시간 절감',
      category: '업무효율',
      status: 'DRAFT',
    },
  })

  // Proposal 2: SUBMITTED
  await prisma.proposal.upsert({
    where: { id: 2 },
    update: {},
    create: {
      proposerId: proposerUser.id,
      title: '생산라인 동선 개선',
      asIs: '현재 생산라인 동선이 비효율적으로 구성되어 작업자 이동 거리가 길고 병목 현상이 발생함',
      toBe: '생산라인 재배치를 통해 작업 동선을 최적화하고 병목 구간을 제거함',
      expectedEffect: '생산성 15% 향상 및 작업자 피로도 감소',
      category: '생산',
      status: 'SUBMITTED',
      submittedAt: new Date(),
    },
  })

  // Proposal 3: COMPLETED with full lifecycle
  const completedProposal = await prisma.proposal.upsert({
    where: { id: 3 },
    update: {},
    create: {
      proposerId: proposerUser.id,
      title: '불량률 저감 제안',
      asIs: '현재 생산 불량률이 월 평균 3%로 원가 손실 및 납기 지연이 발생하고 있음',
      toBe: '작업 표준서 개정 및 검사 주기 단축을 통해 불량률을 1% 이하로 낮춤',
      expectedEffect: '불량률 66% 감소로 연간 약 5천만원의 원가 절감 효과',
      category: '품질',
      status: 'COMPLETED',
      submittedAt: new Date('2026-03-01'),
    },
  })

  // Review for proposal 3
  await prisma.review.upsert({
    where: { proposalId: completedProposal.id },
    update: {},
    create: {
      proposalId: completedProposal.id,
      reviewerId: reviewerUser.id,
      decision: 'ADOPTED',
      grade: 'A',
      reason: '구체적인 개선 방안과 기대 효과가 명확하게 제시되었으며 실현 가능성이 높음',
      reviewedAt: new Date('2026-03-10'),
    },
  })

  // Implementation for proposal 3
  await prisma.implementation.upsert({
    where: { proposalId: completedProposal.id },
    update: {},
    create: {
      proposalId: completedProposal.id,
      progressNote: '작업 표준서 개정 완료 및 검사 주기 2일에서 1일로 단축 적용',
      feedback: '실제 불량률이 0.8%로 감소하여 목표 달성. 작업자 만족도도 향상됨',
      startedAt: new Date('2026-03-15'),
      completedAt: new Date('2026-05-31'),
    },
  })

  // Reward for proposal 3
  await prisma.reward.upsert({
    where: { proposalId: completedProposal.id },
    update: {},
    create: {
      proposalId: completedProposal.id,
      userId: proposerUser.id,
      departmentId: deptProd.id,
      grade: 'A',
      amount: 200000,
      payMonth: '2026-06',
      status: 'PENDING',
    },
  })

  console.log('Seed completed successfully.')
  console.log('  Departments:', deptMgmt.name, deptProd.name)
  console.log('  Users:', adminUser.employeeNo, reviewerUser.employeeNo, proposerUser.employeeNo)
  console.log('  Proposals: 3 created (DRAFT, SUBMITTED, COMPLETED)')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
