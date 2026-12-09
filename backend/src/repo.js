import pg from 'pg';

export function createPool() {
  // Connection settings come from the standard PG* environment variables:
  // PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
  return new pg.Pool({ max: 5, connectionTimeoutMillis: 5000 });
}

export async function waitForDatabase(pool, { attempts = 30, delayMs = 2000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      console.log(`Database not ready (attempt ${i}/${attempts}): ${err.message}`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error('Could not connect to the database.');
}

export async function migrate(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id         SERIAL PRIMARY KEY,
      title      VARCHAR(120) NOT NULL,
      status     VARCHAR(10)  NOT NULL DEFAULT 'todo'
                 CHECK (status IN ('todo', 'doing', 'done')),
      created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
    )
  `);
}

export function createPgRepo(pool) {
  return {
    async ping() {
      await pool.query('SELECT 1');
    },
    async list() {
      const { rows } = await pool.query('SELECT * FROM tasks ORDER BY id');
      return rows;
    },
    async create(title) {
      const { rows } = await pool.query(
        'INSERT INTO tasks (title) VALUES ($1) RETURNING *',
        [title]
      );
      return rows[0];
    },
    async update(id, { title, status }) {
      const { rows } = await pool.query(
        `UPDATE tasks
            SET title  = COALESCE($2, title),
                status = COALESCE($3, status)
          WHERE id = $1
      RETURNING *`,
        [id, title ?? null, status ?? null]
      );
      return rows[0] ?? null;
    },
    async remove(id) {
      const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
      return rowCount > 0;
    },
  };
}
