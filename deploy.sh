#!/bin/sh
# EC2에서 실행하는 배포 스크립트.
# 최초 1회는 DEPLOYMENT.md 의 사전 준비(.env.deploy 작성)를 먼저 끝낼 것.
set -e

cd "$(dirname "$0")"

if [ ! -f .env.deploy ]; then
  echo "오류: .env.deploy 가 없습니다. 'cp .env.deploy.example .env.deploy' 후 값을 채우세요." >&2
  exit 1
fi

echo "==> git pull"
git pull --ff-only

echo "==> docker compose up -d --build"
docker compose --env-file .env.deploy up -d --build

echo "==> 상태"
docker compose ps
echo "완료. 앱: http://<EC2-IP>:3000  (로그: docker compose logs -f app)"
