import { z } from 'zod'

export const loginSchema = z.object({
  employeeNo: z.string().min(1, '사번을 입력하세요'),
  password: z.string().min(1, '비밀번호를 입력하세요'),
})

export type LoginInput = z.infer<typeof loginSchema>

export const proposalSchema = z.object({
  title: z.string().min(1, '제목을 입력하세요'),
  asIs: z.string().min(1, '현재 상태를 입력하세요'),
  toBe: z.string().min(1, '개선 내용을 입력하세요'),
  expectedEffect: z.string().min(1, '기대 효과를 입력하세요'),
  category: z.string().default('기타'),
})

export type ProposalInput = z.infer<typeof proposalSchema>

export const reviewSchema = z
  .object({
    decision: z.enum(['ADOPTED', 'REJECTED']),
    grade: z.enum(['S', 'A', 'B', 'C']).optional().nullable(),
    reason: z.string().min(1, '심사 의견을 입력하세요'),
  })
  .refine(
    (data) => {
      if (data.decision === 'ADOPTED') return !!data.grade
      return true
    },
    { message: '채택 시 등급을 선택하세요', path: ['grade'] }
  )
  .refine(
    (data) => {
      if (data.decision === 'REJECTED') return !data.grade
      return true
    },
    { message: '반려 시 등급을 선택하지 마세요', path: ['grade'] }
  )

export type ReviewInput = z.infer<typeof reviewSchema>

export const implementationSchema = z.object({
  progressNote: z.string().default(''),
  feedback: z.string().default(''),
  complete: z.boolean().default(false),
})

export type ImplementationInput = z.infer<typeof implementationSchema>
