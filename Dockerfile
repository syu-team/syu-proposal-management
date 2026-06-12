# 제안관리시스템 — Next.js (next start) 멀티스테이지 빌드
# syu-erigo-new 배포 패턴 준용 (npm 기반). EC2 + docker-compose 로 app+postgres 동시 기동.
FROM node:20-slim AS base
RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ── build: 전체 deps 설치 + prisma client 생성 + next build ──
FROM base AS build
COPY package.json package-lock.json ./
# embedded-postgres(로컬 전용)의 플랫폼 바이너리는 운영 이미지에 불필요하나,
# tailwind oxide 등 다른 optional 네이티브 deps가 필요하므로 전체 설치한다.
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# ── runtime: build 레이어 재사용(prisma engine·tsx·prisma CLI 포함) ──
FROM build AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
EXPOSE 3000
# 부팅 시: migrate deploy → (DB 비었으면) seed + 시퀀스 보정 → next start
RUN chmod +x docker-entrypoint.sh
ENTRYPOINT ["./docker-entrypoint.sh"]
