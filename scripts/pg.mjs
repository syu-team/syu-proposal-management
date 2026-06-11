import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const databaseDir = resolve(projectRoot, '.pgdata');

const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'postgres',
  port: 55432,
  persistent: true,
});

const DATABASE_URL = 'postgresql://postgres:postgres@localhost:55432/postgres';

const command = process.argv[2];

async function main() {
  if (command === 'init') {
    const alreadyInit = existsSync(resolve(databaseDir, 'PG_VERSION'));
    if (!alreadyInit) {
      console.log('[pg] Initialising database directory...');
      await pg.initialise();
      console.log('[pg] Starting to complete init...');
      await pg.start();
      console.log('[pg] Init complete. Stopping...');
      await pg.stop();
      console.log('[pg] Database initialised at', databaseDir);
    } else {
      console.log('[pg] Database already initialised at', databaseDir);
    }
    process.exit(0);
  } else if (command === 'start') {
    const alreadyInit = existsSync(resolve(databaseDir, 'PG_VERSION'));
    if (!alreadyInit) {
      console.log('[pg] Initialising database directory...');
      await pg.initialise();
      console.log('[pg] Initialisation complete.');
    } else {
      console.log('[pg] Using existing database directory:', databaseDir);
    }

    console.log('[pg] Starting PostgreSQL...');
    await pg.start();
    console.log('[pg] PostgreSQL started.');
    console.log('[pg] DATABASE_URL=' + DATABASE_URL);

    // Graceful shutdown
    const shutdown = async (signal) => {
      console.log(`\n[pg] Received ${signal}, stopping PostgreSQL...`);
      try {
        await pg.stop();
        console.log('[pg] PostgreSQL stopped.');
      } catch (e) {
        console.error('[pg] Error stopping:', e);
      }
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    // Keep alive
    await new Promise(() => {});
  } else {
    console.error('[pg] Unknown command. Use: node scripts/pg.mjs start|init');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[pg] Fatal error:', err);
  process.exit(1);
});
