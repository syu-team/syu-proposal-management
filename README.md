# 제안관리시스템 (Proposal Management System)

사내 제안 접수부터 심사, 반영 진행, 피드백, 포상금 지급, 진행현황 조회까지 전 과정을 관리하는 웹 애플리케이션입니다.

## 기술 스택

| 항목 | 기술 |
|------|------|
| 프레임워크 | Next.js 16 (App Router, Server Components) |
| 언어 | TypeScript |
| 스타일링 | Tailwind CSS v4 + shadcn/ui |
| ORM | Prisma 7 (PostgreSQL) |
| 데이터베이스 | embedded-postgres (Docker 불필요) |
| 인증 | HMAC-SHA256 서명 세션 쿠키 (bcryptjs) |
| 테스트 | Vitest |

## 사전 요구사항

- Node.js 20 이상

## 로컬 개발 환경 설정

### 1. 의존성 설치

```bash
npm install
```

### 2. 로컬 PostgreSQL 시작

embedded-postgres를 사용하므로 Docker 설치 없이 로컬 DB를 실행할 수 있습니다.

```bash
npm run db:start
```

터미널을 열어 두거나 백그라운드(`npm run db:start &`)로 실행하세요. 데이터 디렉터리는 `.pgdata/`에 저장됩니다.

### 3. 마이그레이션 및 초기 데이터 적재 (최초 1회)

```bash
npx prisma migrate dev   # 스키마 마이그레이션
npm run db:seed           # 데모 계정 및 샘플 제안 생성
```

### 4. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

## 데모 계정

| 계정 | 비밀번호 | 역할 | 설명 |
|------|----------|------|------|
| admin | pass1234 | 관리자 (ADMIN) | 전체 제안 조회, 포상금 관리, 심사 |
| reviewer | pass1234 | 심사자 (REVIEWER) | 심사 대기 제안 조회 및 심사 |
| proposer | pass1234 | 제안자 (PROPOSER) | 제안 등록 및 자신의 제안 조회 |

## 주요 기능

제안 프로세스 전체를 단계별로 지원합니다.

| 단계 | 경로 | 역할 | 설명 |
|------|------|------|------|
| 제안등록 | `/proposals/new` | 제안자·관리자 | 신규 제안 작성 및 임시저장/제출 |
| 제안목록 | `/proposals` | 전체 | 제안자는 자신의 제안만, 심사자·관리자는 전체 조회 |
| 심사 | `/review` | 심사자·관리자 | 제출된 제안 채택/미채택 및 등급(S/A/B/C) 결정 |
| 반영진행 | `/implementation/[id]` | 관리자 | 채택 제안의 진행 노트 및 피드백 관리 |
| 포상금 | `/rewards` | 관리자 | 포상금 결재 상신 및 지급 처리 (G/W 연동) |
| 진행현황 | `/status` | 전체 | 제안·심사중·심사완료·등급별 요약 및 목록 (모바일 친화) |

## 그룹웨어(G/W) 연동

포상금 결재상신 및 경비처리 G/W 연동 로직은 `src/lib/groupware.ts`에 mock으로 구현되어 있습니다. 실제 그룹웨어와 연동할 때는 이 파일만 교체하면 됩니다.

## 테스트

```bash
npm test
```

단위 테스트(제안 상태 전이, 포상금 계산 로직)를 실행합니다.

## 환경 변수

| 변수 | 설명 | 기본값 |
|------|------|--------|
| `DATABASE_URL` | PostgreSQL 연결 문자열 | `postgresql://postgres:postgres@localhost:55432/postgres` |
| `SESSION_SECRET` | 세션 쿠키 HMAC 서명 키 | `dev-secret-change-me` (프로덕션에서 반드시 변경) |

`.env` 파일을 프로젝트 루트에 생성하여 설정하세요. 프로덕션 배포 시 `SESSION_SECRET`을 충분히 긴 무작위 문자열로 교체하는 것을 권장합니다.

## 배포 (AWS EC2 + Docker Compose)

앱과 PostgreSQL을 한 EC2 인스턴스에 docker-compose로 함께 기동합니다. 부팅 시 자동으로
마이그레이션 적용 + (최초 1회) 시드가 수행됩니다.

```bash
cp .env.deploy.example .env.deploy   # 값 채우기 (POSTGRES_PASSWORD, DATABASE_URL, SESSION_SECRET)
./deploy.sh                          # = git pull + docker compose up -d --build
```

자세한 절차는 **[DEPLOYMENT.md](DEPLOYMENT.md)** 참조.
