import { requireRole } from '@/lib/rbac'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProposalForm } from '@/components/proposal-form'
import { newProposalAction } from '@/actions/proposal'

export default async function NewProposalPage() {
  await requireRole(['PROPOSER', 'ADMIN'])

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">제안 등록</h1>
        <p className="text-sm text-gray-500 mt-1">새로운 개선 제안을 등록합니다.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">제안 내용</CardTitle>
        </CardHeader>
        <CardContent>
          <ProposalForm
            formAction={newProposalAction}
            showDraftButton={true}
            submitLabel="제출"
          />
        </CardContent>
      </Card>
    </div>
  )
}
