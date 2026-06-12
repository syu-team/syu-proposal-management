#!/bin/sh
# 컨테이너 부팅 시 DB 준비: 마이그레이션 적용 → 최초 1회 시드 → 시퀀스 보정 → 앱 기동
set -e

echo "[entrypoint] prisma migrate deploy"
npx prisma migrate deploy

STATE=$(node scripts/db-check.mjs)
if [ "$STATE" = "EMPTY" ]; then
  echo "[entrypoint] empty DB detected → seeding initial data"
  npm run db:seed
  echo "[entrypoint] fixing id sequences"
  node scripts/fix-sequences.mjs
else
  echo "[entrypoint] existing data found → skip seed"
fi

echo "[entrypoint] starting Next.js (next start)"
exec npm start
