import { createApp } from './app.js';
import { createPool, createPgRepo, migrate, waitForDatabase } from './repo.js';

const port = Number(process.env.PORT) || 3000;
const pool = createPool();

await waitForDatabase(pool);
await migrate(pool);

const server = createApp(createPgRepo(pool)).listen(port, () => {
  console.log(`Taskboard API listening on port ${port}`);
});

async function shutdown() {
  console.log('Shutting down...');
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
