'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { ReviewActionState } from '@/actions/review'

type ReviewFormProps = {
  formAction: (prevState: ReviewActionState, formData: FormData) => Promise<ReviewActionState>
}

const initialState: ReviewActionState = null

export function ReviewForm({ formAction }: ReviewFormProps) {
  const [state, action, pending] = useActionState(formAction, initialState)
  const [decision, setDecision] = useState<'ADOPTED' | 'REJECTED' | ''>('')

  return (
    <div className="space-y-5">
      {state?.error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">{state.error}</div>
      )}

      <form action={action} className="space-y-5">
        {/* 심사 결정 */}
        <div className="space-y-2">
          <Label>심사 결정 *</Label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="decision"
                value="ADOPTED"
                checked={decision === 'ADOPTED'}
                onChange={() => setDecision('ADOPTED')}
                disabled={pending}
                className="accent-green-600"
                required
              />
              <span className="text-sm font-medium text-green-700">채택</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="decision"
                value="REJECTED"
                checked={decision === 'REJECTED'}
                onChange={() => setDecision('REJECTED')}
                disabled={pending}
                className="accent-red-600"
              />
              <span className="text-sm font-medium text-red-700">미채택</span>
            </label>
          </div>
        </div>

        {/* 평가등급 — only shown when ADOPTED */}
        {decision === 'ADOPTED' && (
          <div className="space-y-2">
            <Label htmlFor="grade">평가등급 *</Label>
            <select
              id="grade"
              name="grade"
              disabled={pending}
              required
              defaultValue=""
              className="flex h-9 w-full max-w-xs rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="" disabled>
                등급 선택
              </option>
              <option value="S">S등급</option>
              <option value="A">A등급</option>
              <option value="B">B등급</option>
              <option value="C">C등급</option>
            </select>
          </div>
        )}

        {/* When REJECTED, send empty grade so server knows to skip it */}
        {decision === 'REJECTED' && (
          <input type="hidden" name="grade" value="" />
        )}

        {/* 사유 */}
        <div className="space-y-2">
          <Label htmlFor="reason">사유 *</Label>
          <Textarea
            id="reason"
            name="reason"
            placeholder="심사 의견을 입력하세요"
            required
            disabled={pending}
            className="min-h-28"
          />
        </div>

        <div className="pt-2">
          <Button type="submit" disabled={pending || decision === ''}>
            {pending ? '저장 중...' : '심사 저장'}
          </Button>
        </div>
      </form>
    </div>
  )
}
