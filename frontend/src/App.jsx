import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const COLUMNS = [
  { status: 'todo', title: 'To do', empty: 'Nothing waiting. Add a task above.' },
  { status: 'doing', title: 'In progress', empty: 'Nothing in progress.' },
  { status: 'done', title: 'Done', empty: 'No finished tasks yet.' },
];

// Which moves a card offers, per column.
const MOVES = {
  todo: [{ to: 'doing', label: 'Start' }],
  doing: [
    { to: 'todo', label: 'Back' },
    { to: 'done', label: 'Finish' },
  ],
  done: [{ to: 'doing', label: 'Reopen' }],
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dbUp, setDbUp] = useState(null);

  const load = useCallback(async () => {
    try {
      setTasks(await api.list());
      setError('');
    } catch (err) {
      setError(`Can't load tasks. ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    api.health().then(() => setDbUp(true)).catch(() => setDbUp(false));
  }, [load]);

  async function run(action) {
    try {
      await action();
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function addTask(event) {
    event.preventDefault();
    const value = title.trim();
    if (!value) return;
    setTitle('');
    run(() => api.create(value));
  }

  const done = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="page">
      <header className="top">
        <div>
          <h1>Taskboard v2</h1>
          <p className="summary">
            {tasks.length === 0
              ? 'No tasks yet'
              : `${done} of ${tasks.length} tasks finished`}
          </p>
        </div>
        <form className="add" onSubmit={addTask}>
          <label htmlFor="new-task" className="sr-only">New task</label>
          <input
            id="new-task"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs doing?"
            maxLength={120}
            autoComplete="off"
          />
          <button type="submit" className="primary">Add task</button>
        </form>
      </header>

      {error && (
        <div className="error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => { setError(''); load(); }}>Retry</button>
        </div>
      )}

      <main className="board" aria-busy={loading}>
        {COLUMNS.map((col) => {
          const items = tasks.filter((t) => t.status === col.status);
          return (
            <section key={col.status} className={`column ${col.status}`} aria-labelledby={`h-${col.status}`}>
              <h2 id={`h-${col.status}`}>
                {col.title}
                <span className="count">{items.length}</span>
              </h2>
              {!loading && items.length === 0 && <p className="empty">{col.empty}</p>}
              <ul>
                {items.map((task) => (
                  <li key={task.id} className="card">
                    <p>{task.title}</p>
                    <div className="actions">
                      {MOVES[task.status].map((move) => (
                        <button
                          key={move.to}
                          type="button"
                          onClick={() => run(() => api.move(task.id, move.to))}
                        >
                          {move.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="danger"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => run(() => api.remove(task.id))}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </main>

      <footer className="foot">
        <span className={`dot ${dbUp === null ? '' : dbUp ? 'up' : 'down'}`} aria-hidden="true" />
        {dbUp === null && 'Checking database'}
        {dbUp === true && 'Connected to the database'}
        {dbUp === false && 'Database unreachable'}
      </footer>
    </div>
  );
}
