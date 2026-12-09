import express from 'express';

export const STATUSES = ['todo', 'doing', 'done'];

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function cleanTitle(value) {
  if (typeof value !== 'string') return null;
  const title = value.trim();
  return title.length >= 1 && title.length <= 120 ? title : null;
}

export function createApp(repo) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', async (req, res) => {
    try {
      await repo.ping();
      res.json({ status: 'ok', database: 'up' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'down' });
    }
  });

  app.get('/api/tasks', wrap(async (req, res) => {
    res.json(await repo.list());
  }));

  app.post('/api/tasks', wrap(async (req, res) => {
    const title = cleanTitle(req.body?.title);
    if (!title) {
      return res.status(400).json({ error: 'Title is required and must be 120 characters or fewer.' });
    }
    res.status(201).json(await repo.create(title));
  }));

  app.patch('/api/tasks/:id', wrap(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid task id.' });

    const changes = {};
    if (req.body?.title !== undefined) {
      const title = cleanTitle(req.body.title);
      if (!title) return res.status(400).json({ error: 'Title must be 1 to 120 characters.' });
      changes.title = title;
    }
    if (req.body?.status !== undefined) {
      if (!STATUSES.includes(req.body.status)) {
        return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}.` });
      }
      changes.status = req.body.status;
    }
    if (Object.keys(changes).length === 0) {
      return res.status(400).json({ error: 'Nothing to update.' });
    }

    const task = await repo.update(id, changes);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    res.json(task);
  }));

  app.delete('/api/tasks/:id', wrap(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid task id.' });
    const removed = await repo.remove(id);
    if (!removed) return res.status(404).json({ error: 'Task not found.' });
    res.status(204).end();
  }));

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body is not valid JSON.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return app;
}
