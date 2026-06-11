# 제안관리시스템 설계 (Proposal Management System)

작성일: 2026-06-12
출처: `files/제안관리시스템(프로세스)V1.0.pptx` (프로세스 기획서)

## 1. 목적 / 배경

직원 제안의 **등록 → 심사(채택/미채택) → 업무반영 → 개선효과 피드백 → 포상금 지급 → 진행현황 조회**
전 과정을 관리하는 사내 웹 시스템. PPT 다이어그램의 핵심은 **「제안 정보」가 모든 단계가
읽고 쓰는 중앙 데이터 허브**라는 점이며, 이를 데이터 모델 중심으로 그대로 반영한다.

## 2. 범위 (이번 구현)

- ✅ 웹 풀스택 + 반응형(모바일 화면 대응)
- ✅ 제안등록 / 심사 / 반영진행 / 피드백 / 포상금 / 진행현황 전 흐름 동작
- ✅ 자체 간단 인증 + 역할(제안자/심사자/관리자)
- ⚠️ G/W(그룹웨어) 연동은 **mock 인터페이스**로 구조만 구현 (실제 API·인증정보 확보 시 교체)
- ❌ 네이티브 모바일 앱 (반응형 웹으로 대체)

## 3. 기술 스택

- **Next.js (App Router) + TypeScript** — 화면 + 서버로직 단일 코드베이스
- **Prisma ORM + PostgreSQL** — 데이터 계층
- **Tailwind CSS + shadcn/ui** — 반응형 UI
- **Zod** — 입력 검증
- **Vitest** — 단위 테스트 (상태 전이, 포상금 산정)
- 인증: 쿠키 세션 기반 자체 인증(사번/비밀번호) + 역할 미들웨어

## 4. 데이터 모델 (제안 중심 허브)

```
User        (id, employeeNo 사번, name, departmentId, email, passwordHash,
             role[PROPOSER|REVIEWER|ADMIN])
Department  (id, name)
Proposal    (id, proposerId, title 제목, asIs 현황, toBe 개선안, expectedEffect 기대효과,
             category, status, createdAt, submittedAt)
Review      (id, proposalId, reviewerId, decision[ADOPTED|REJECTED], grade, reason 사유,
             reviewedAt)
Implementation (id, proposalId, progressNote 진행메모, feedback 개선효과,
             startedAt, completedAt)
Reward      (id, proposalId, userId, departmentId, grade, amount, payMonth 'YYYY-MM',
             status[PENDING|APPROVED|PAID], gwApprovalRef, gwExpenseRef)
```

### Proposal 상태 전이 (PPT 흐름 그대로)

```
DRAFT(임시저장) → SUBMITTED(제출) → UNDER_REVIEW(심사중)
   → ADOPTED(채택) → IN_PROGRESS(반영진행) → COMPLETED(반영완료)
   → REJECTED(미채택)  (종료)
```

### 평가등급 / 포상금 기준 (확정)

| 등급 | 포상금(원) |
|------|-----------|
| S | 300,000 |
| A | 200,000 |
| B | 100,000 |
| C | 50,000 |

- 채택 시에만 등급 부여. 미채택은 등급 없음.
- 포상금은 월(payMonth) 단위로 집계, 관리자가 지급 처리.

## 5. 화면 구성 (역할별)

| 화면 | 역할 | 다이어그램 단계 |
|------|------|----------------|
| 로그인 / 대시보드(역할별 요약) | 전체 | — |
| 제안등록 (임시저장/제출) | 제안자 | 1.제안등록 |
| 심사등록 (대상조회 → 채택/미채택 + 등급 + 사유) | 심사자 | 2.제안심사, 3.채택/미채택 |
| 반영진행 등록 (진행상태 + FEEDBACK 입력) | 심사자/관리자 | 4.업무반영, 5.개선효과 |
| 포상금 관리 (등급별·개인·부서별 현황, 월 지급, G/W 연동) | 관리자 | 6.포상금 지급 |
| 진행현황 조회 (제안/심사중/심사완료/등급조회, 모바일 요약뷰) | 전체 | 7.진행현황 |

## 6. 데이터 흐름

모든 단계가 `Proposal` 레코드를 읽고 갱신(중앙 허브). 흐름:

1. 제안자가 제안 등록(임시저장 가능) → 제출 시 SUBMITTED
2. 심사자가 심사등록 → 채택(등급 부여, ADOPTED) 또는 미채택(REJECTED)
3. 채택 건은 반영진행 등록(IN_PROGRESS) → 진행메모/피드백 입력
4. 반영완료(COMPLETED) 시 해당 월 `Reward` 자동 생성(등급별 금액)
5. 관리자가 포상금 관리에서 G/W 결재상신(`submitApproval`)·지출결의(`submitExpense`) 호출 → status PAID
6. 진행현황 화면에서 전체/개인 상태 조회 (모바일 요약 포함)

## 7. G/W 연동 인터페이스 (mock)

`lib/groupware.ts`:
```ts
submitApproval(reward): Promise<{ approvalRef: string }>   // 포상지급 결재 상신
submitExpense(reward): Promise<{ expenseRef: string }>     // 포상지급 지출결의
```
mock은 가짜 ref를 반환하고 지연을 시뮬레이션. 실제 연동 시 이 파일만 교체.

## 8. 테스트 / 시드

- 단위 테스트: 상태 전이 유효성, 포상금 산정 함수.
- 시드: 제안자·심사자·관리자 계정 + 부서 + 샘플 제안 몇 건으로 전 흐름 데모 가능.

## 9. 구현 진행 방식 (sub-agent 병렬)

1. DB 스키마·Prisma·시드 (기반)
2. 인증·역할·공통 레이아웃
3. 제안등록 / 심사 / 반영진행 화면 + 서버액션
4. 포상금 / 진행현황 / G/W mock

순차 통합 후 빌드·린트·테스트 검증.

## 10. 비범위 (YAGNI)

- 네이티브 모바일 앱, 실제 그룹웨어 연동, 파일 첨부 스토리지, 다국어, 알림(메일/푸시).
  추후 별도 사이클로 확장.
