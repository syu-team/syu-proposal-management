/**
 * 포상지급 결재 상신 / 지출결의 그룹웨어 연동
 *
 * 현재 mock 구현 — 실제 그룹웨어 연동 시 이 파일만 교체하면 됩니다.
 * 인터페이스(GroupwareReward, submitApproval, submitExpense)는 유지하세요.
 */

export interface GroupwareReward {
  id: number
  userName: string
  amount: number
  payMonth: string
  grade: string
}

/**
 * 포상지급 결재 상신
 * @returns approvalRef — 결재 참조번호 (예: GW-APPR-2026-06-3-lx2k)
 */
export async function submitApproval(
  reward: GroupwareReward
): Promise<{ approvalRef: string }> {
  // mock: 그룹웨어 API 호출 시뮬레이션
  await new Promise((r) => setTimeout(r, 150))
  const suffix = Date.now().toString(36).slice(-4)
  const approvalRef = `GW-APPR-${reward.payMonth}-${reward.id}-${suffix}`
  return { approvalRef }
}

/**
 * 지출결의 상신
 * @returns expenseRef — 지출결의 참조번호 (예: GW-EXP-2026-06-3-m9fz)
 */
export async function submitExpense(
  reward: GroupwareReward
): Promise<{ expenseRef: string }> {
  // mock: 그룹웨어 API 호출 시뮬레이션
  await new Promise((r) => setTimeout(r, 150))
  const suffix = Date.now().toString(36).slice(-4)
  const expenseRef = `GW-EXP-${reward.payMonth}-${reward.id}-${suffix}`
  return { expenseRef }
}
