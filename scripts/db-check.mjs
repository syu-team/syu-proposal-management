// DB 가 비었는지 확인 → 'EMPTY' 또는 'HASDATA' 출력. 오류 시 안전하게 'HASDATA'(시드 생략).
import pg from 'pg'

const connectionString = process.env.DATABASE_URL
const client = new pg.Client({ connectionString })

try {
  await client.connect()
  const res = await client.query('SELECT COUNT(*)::int AS n FROM "User"')
  console.log(res.rows[0].n === 0 ? 'EMPTY' : 'HASDATA')
} catch {
  // User 테이블이 없거나 접속 실패 등 — 시드를 강행하지 않고 앱 기동을 우선한다.
  console.log('HASDATA')
} finally {
  await client.end().catch(() => {})
}
