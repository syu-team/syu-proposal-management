# 배포 가이드 (AWS EC2 + Docker Compose)

`syu-erigo-new` 와 동일한 패턴: Next.js를 멀티스테이지 Docker로 빌드해 `next start` 로 구동하고,
**앱과 PostgreSQL을 같은 EC2 인스턴스에 docker-compose로 함께** 띄운다.

## 구성

| 서비스 | 내용 |
|--------|------|
| `app`  | Next.js 16 프로덕션 서버. 호스트 `3000` 포트로 서비스. 부팅 시 자동 마이그레이션 + (최초 1회) 시드 |
| `db`   | PostgreSQL 16. 데이터는 named volume `pgdata` 에 영속. compose 내부 네트워크로만 접근(외부 미노출) |

앱은 `DATABASE_URL` 의 host `db`(compose 서비스명)로 DB에 접속한다.

## 사전 준비 (EC2)

1. EC2(Ubuntu 등)에 Docker + Docker Compose plugin 설치:
   ```bash
   sudo apt-get update && sudo apt-get install -y docker.io docker-compose-plugin
   sudo usermod -aG docker $USER   # 재로그인 후 적용
   ```
2. 보안그룹에서 **3000 포트**(또는 앞단 nginx 사용 시 80/443) 인바운드 허용.
3. 레포 클론(Private repo이므로 인증 필요 — deploy key 또는 `gh auth`/PAT):
   ```bash
   git clone https://github.com/ssjokelife/syu-proposal-management.git
   cd syu-proposal-management
   ```

## 환경변수

```bash
cp .env.deploy.example .env.deploy
# .env.deploy 편집:
#  - POSTGRES_PASSWORD : 강력한 비밀번호
#  - DATABASE_URL      : 위 비밀번호와 동일하게 (host는 db 유지)
#  - SESSION_SECRET    : openssl rand -hex 32 결과 등 길고 무작위인 값
```
`.env.deploy` 는 git에 올라가지 않는다(.gitignore 처리됨).

## 배포 / 업데이트

```bash
./deploy.sh
# 내부적으로: git pull → docker compose --env-file .env.deploy up -d --build
```
또는 수동:
```bash
docker compose --env-file .env.deploy up -d --build
```

첫 기동 시 `app` 컨테이너가 자동으로:
1. `prisma migrate deploy` 로 스키마 적용
2. DB가 비어 있으면 `db:seed` 실행(데모 계정/샘플 제안) + id 시퀀스 보정
3. `next start` 로 앱 기동

## 확인 / 운영

```bash
docker compose ps                 # 상태
docker compose logs -f app        # 앱 로그
docker compose logs -f db         # DB 로그
docker compose down               # 중지(데이터 볼륨은 보존)
docker compose down -v            # 중지 + DB 데이터 삭제(주의)
```

접속: `http://<EC2-PUBLIC-IP>:3000`

데모 계정(비번 `pass1234`): `admin` / `reviewer` / `proposer`
> 운영 전환 시 데모 계정/비밀번호는 반드시 변경하거나 제거할 것.

## (선택) nginx 리버스 프록시 / HTTPS

도메인·TLS가 필요하면 EC2에 nginx를 두고 `proxy_pass http://localhost:3000;` 로 연결하고
certbot으로 인증서를 발급한다. (erigo 패턴과 동일)

## 백업

DB 백업:
```bash
docker compose exec db pg_dump -U proposal proposal > backup_$(date +%Y%m%d).sql
```
