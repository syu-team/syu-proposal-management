// 시드가 일부 행을 명시적 id(예: Proposal 1~3)로 넣어 시퀀스가 뒤처질 수 있다.
// 각 테이블의 id 시퀀스를 현재 MAX(id)로 맞춰 이후 INSERT 충돌을 방지한다.
import pg from 'pg'

const tables = ['Department', 'User', 'Proposal', 'Review', 'Implementation', 'Reward']
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })

try {
  await client.connect()
  for (const t of tables) {
    await client.query(
      `SELECT setval(
         pg_get_serial_sequence('"${t}"', 'id'),
         GREATEST((SELECT COALESCE(MAX(id), 1) FROM "${t}"), 1)
       )`,
    )
  }
  console.log('[fix-sequences] done')
} catch (e) {
  console.error('[fix-sequences] failed:', e.message)
} finally {
  await client.end().catch(() => {})
}
