import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

// In-memory stand-in for the database, so tests need no Postgres.
function createMemoryRepo() {
  let tasks = [];
  let nextId = 1;
  return {
    async ping() {},
    async list() { return tasks; },
    async create(title) {
      const task = { id: nextId++, title, status: 'todo', created_at: new Date().toISOString() };
      tasks.push(task);
      return task;
    },
    async update(id, changes) {
      const task = tasks.find((t) => t.id === id);
      if (!task) return null;
      Object.assign(task, changes);
      return task;
    },
    async remove(id) {
      const before = tasks.length;
      tasks = tasks.filter((t) => t.id !== id);
      return tasks.length < before;
    },
  };
}

let server;
let base;

before(async () => {
  server = createApp(createMemoryRepo()).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const send = (path, method = 'GET', body) =>
  fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test('health check reports the database is up', async () => {
  const res = await send('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok', database: 'up' });
});

test('creates a task with status todo', async () => {
  const res = await send('/api/tasks', 'POST', { title: '  Write report  ' });
  assert.equal(res.status, 201);
  const task = await res.json();
  assert.equal(task.title, 'Write report');
  assert.equal(task.status, 'todo');
});

test('rejects an empty title', async () => {
  const res = await send('/api/tasks', 'POST', { title: '   ' });
  assert.equal(res.status, 400);
});

test('lists tasks', async () => {
  const res = await send('/api/tasks');
  assert.equal(res.status, 200);
  assert.ok((await res.json()).length >= 1);
});

test('moves a task to another column', async () => {
  const created = await (await send('/api/tasks', 'POST', { title: 'Move me' })).json();
  const res = await send(`/api/tasks/${created.id}`, 'PATCH', { status: 'doing' });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'doing');
});

test('rejects an unknown status', async () => {
  const created = await (await send('/api/tasks', 'POST', { title: 'Bad status' })).json();
  const res = await send(`/api/tasks/${created.id}`, 'PATCH', { status: 'finished' });
  assert.equal(res.status, 400);
});

test('returns 404 for a missing task', async () => {
  const res = await send('/api/tasks/9999', 'PATCH', { status: 'done' });
  assert.equal(res.status, 404);
});

test('deletes a task', async () => {
  const created = await (await send('/api/tasks', 'POST', { title: 'Delete me' })).json();
  const res = await send(`/api/tasks/${created.id}`, 'DELETE');
  assert.equal(res.status, 204);
  assert.equal((await send(`/api/tasks/${created.id}`, 'DELETE')).status, 404);
});
