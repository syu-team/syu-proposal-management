'use client'

import { useActionState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { GRADE_LABEL } from '@/lib/proposal-display'
import type { ImplementationActionState } from '@/actions/implementation'
import type { Grade, RewardStatus } from '@prisma/client'

type RewardInfo = {
  grade: Grade
  amount: number
  payMonth: string
  status: RewardStatus
}

type ImplementationData = {
  progressNote: string
  feedback: string
  completedAt: Date | null
}

type ImplementationFormProps = {
  proposalId: number
  formAction: (
    prevState: ImplementationActionState,
    formData: FormData
  ) => Promise<ImplementationActionState>
  implementation: ImplementationData | null
  reward: RewardInfo | null
  isCompleted: boolean
}

const initialState: ImplementationActionState = null

const REWARD_STATUS_LABEL: Record<RewardStatus, string> = {
  PENDING: '대기중',
  APPROVED: '승인됨',
  PAID: '지급완료',
}

export function ImplementationForm({
  formAction,
  implementation,
  reward,
  isCompleted,
}: ImplementationFormProps) {
  const [state, action, pending] = useActionState(formAction, initialState)
  const completeRef = useRef<HTMLInputElement>(null)

  if (isCompleted) {
    return (
      <div className="space-y-4">
        <div className="rounded-md bg-teal-50 p-3 text-sm text-teal-700 font-medium">
          반영이 완료되었습니다.
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <dt className="text-gray-500">진행메모</dt>
          <dd className="text-gray-900 whitespace-pre-wrap">
            {implementation?.progressNote || '-'}
          </dd>

          <dt className="text-gray-500">개선효과 피드백</dt>
          <dd className="text-gray-900 whitespace-pre-wrap">
            {implementation?.feedback || '-'}
          </dd>

          {implementation?.completedAt && (
            <>
              <dt className="text-gray-500">완료일</dt>
              <dd className="text-gray-900">
                {implementation.completedAt.toLocaleDateString('ko-KR')}
              </dd>
            </>
          )}
        </dl>

        {reward && (
          <div className="mt-4 rounded-md border border-teal-200 bg-teal-50 p-4 space-y-2">
            <p className="text-sm font-semibold text-teal-800">포상 정보</p>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-gray-500">등급</dt>
              <dd className="font-medium">{GRADE_LABEL[reward.grade]}</dd>
              <dt className="text-gray-500">금액</dt>
              <dd className="font-medium">{reward.amount.toLocaleString('ko-KR')}원</dd>
              <dt className="text-gray-500">지급월</dt>
              <dd className="text-gray-900">{reward.payMonth}</dd>
              <dt className="text-gray-500">상태</dt>
              <dd className="text-gray-900">{REWARD_STATUS_LABEL[reward.status]}</dd>
            </dl>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {state?.error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">{state.error}</div>
      )}

      <form action={action} className="space-y-5">
        <input type="hidden" name="complete" ref={completeRef} defaultValue="false" />

        <div className="space-y-2">
          <Label htmlFor="progressNote">진행메모</Label>
          <Textarea
            id="progressNote"
            name="progressNote"
            placeholder="반영 진행 상황을 입력하세요"
            defaultValue={implementation?.progressNote ?? ''}
            disabled={pending}
            className="min-h-28"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="feedback">개선효과 피드백</Label>
          <Textarea
            id="feedback"
            name="feedback"
            placeholder="실제 개선 효과를 입력하세요"
            defaultValue={implementation?.feedback ?? ''}
            disabled={pending}
            className="min-h-28"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <Button
            type="submit"
            variant="outline"
            disabled={pending}
            onClick={() => {
              if (completeRef.current) completeRef.current.value = 'false'
            }}
          >
            {pending ? '저장 중...' : '저장'}
          </Button>
          <Button
            type="submit"
            disabled={pending}
            onClick={() => {
              if (completeRef.current) completeRef.current.value = 'true'
            }}
            className="bg-teal-600 hover:bg-teal-700 text-white"
          >
            {pending ? '처리 중...' : '반영완료'}
          </Button>
        </div>
      </form>
    </div>
  )
}
