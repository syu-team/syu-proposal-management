'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { ProposalActionState } from '@/actions/proposal'

export const CATEGORY_OPTIONS = [
  { value: '업무개선', label: '업무개선' },
  { value: '원가절감', label: '원가절감' },
  { value: '품질향상', label: '품질향상' },
  { value: '안전환경', label: '안전환경' },
  { value: '기타', label: '기타' },
]

type ProposalFormProps = {
  /**
   * A combined action that dispatches to saveDraft or createAndSubmit
   * depending on the hidden `_action` field in formData.
   */
  formAction: (prevState: ProposalActionState, formData: FormData) => Promise<ProposalActionState>
  defaultValues?: {
    title?: string
    category?: string
    asIs?: string
    toBe?: string
    expectedEffect?: string
  }
  showDraftButton?: boolean
  submitLabel?: string
}

const initialState: ProposalActionState = null

export function ProposalForm({
  formAction,
  defaultValues,
  showDraftButton = true,
  submitLabel = '제출',
}: ProposalFormProps) {
  const [state, action, pending] = useActionState(formAction, initialState)

  return (
    <div className="space-y-6 max-w-2xl">
      {state?.error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          {state.error}
        </div>
      )}

      <form action={action} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="title">제목 *</Label>
          <Input
            id="title"
            name="title"
            placeholder="제안 제목을 입력하세요"
            defaultValue={defaultValues?.title}
            required
            disabled={pending}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="category">분류</Label>
          <select
            id="category"
            name="category"
            defaultValue={defaultValues?.category ?? '기타'}
            disabled={pending}
            className="flex h-9 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="asIs">현황 (As-Is) *</Label>
          <Textarea
            id="asIs"
            name="asIs"
            placeholder="현재 상태 또는 문제점을 입력하세요"
            defaultValue={defaultValues?.asIs}
            required
            disabled={pending}
            className="min-h-24"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="toBe">개선안 (To-Be) *</Label>
          <Textarea
            id="toBe"
            name="toBe"
            placeholder="개선 방안을 입력하세요"
            defaultValue={defaultValues?.toBe}
            required
            disabled={pending}
            className="min-h-24"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="expectedEffect">기대효과 *</Label>
          <Textarea
            id="expectedEffect"
            name="expectedEffect"
            placeholder="기대되는 효과를 입력하세요"
            defaultValue={defaultValues?.expectedEffect}
            required
            disabled={pending}
            className="min-h-24"
          />
        </div>

        <div className="flex gap-3 pt-2">
          {showDraftButton && (
            <Button
              type="submit"
              name="_action"
              value="draft"
              variant="outline"
              disabled={pending}
            >
              {pending ? '저장 중...' : '임시저장'}
            </Button>
          )}
          <Button
            type="submit"
            name="_action"
            value="submit"
            disabled={pending}
          >
            {pending ? '처리 중...' : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  )
}
