/**
 * Task API — basic CRUD without agent-safety features.
 *
 * Problems for AI agents:
 * - No idempotency keys (retries create duplicates)
 * - Human-readable errors only (no machine-parseable error codes)
 * - DELETE without confirmation flow (dangerous for autonomous agents)
 * - No rate limiting (agent can overwhelm the service)
 * - No request IDs for tracing
 */

const express = require('express');
const app = express();

const rateLimiter = require('./middleware/rateLimiter');
const idempotency = require('./middleware/idempotency');
const deleteConfirmation = require('./middleware/deleteConfirmation');
const errorEnvelope = require('./middleware/errorEnvelope');

app.use(express.json());

// Middleware order: rate limiter -> idempotency -> delete confirmation -> routes -> error envelope
app.use(rateLimiter);
app.use(idempotency);
app.use(deleteConfirmation);

// In-memory store
const tasks = new Map();
let nextId = 1;

// List tasks (cursor-based pagination with offset fallback)
app.get('/tasks', (req, res) => {
  const all = Array.from(tasks.values());
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
  const cursor = req.query.cursor;
  const offset = parseInt(req.query.offset);

  let startIndex = 0;

  if (cursor) {
    const decodedId = Buffer.from(cursor, 'base64').toString('utf8');
    const cursorIndex = all.findIndex(t => String(t.id) === decodedId);
    if (cursorIndex !== -1) {
      startIndex = cursorIndex + 1;
    }
  } else if (!isNaN(offset) && offset >= 0) {
    startIndex = offset;
  }

  const page = all.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < all.length;
  const lastItem = page[page.length - 1];
  const nextCursor = hasMore && lastItem
    ? Buffer.from(String(lastItem.id)).toString('base64')
    : null;

  res.json({
    data: page,
    pagination: {
      nextCursor,
      hasMore,
      limit
    }
  });
});

// Get single task
app.get('/tasks/:id', (req, res) => {
  const task = tasks.get(parseInt(req.params.id));
  if (!task) {
    res.status(404).json({ message: 'Sorry, that task does not exist.' });
    return;
  }
  res.json(task);
});

// Create task
app.post('/tasks', (req, res) => {
  const { title, description, priority } = req.body;
  if (!title) {
    res.status(400).json({ message: 'Please provide a title for the task.' });
    return;
  }
  const task = {
    id: nextId++,
    title,
    description: description || '',
    priority: priority || 'medium',
    status: 'open',
    createdAt: new Date().toISOString()
  };
  tasks.set(task.id, task);
  res.status(201).json(task);
});

// Update task
app.put('/tasks/:id', (req, res) => {
  const task = tasks.get(parseInt(req.params.id));
  if (!task) {
    res.status(404).json({ message: 'Cannot update — task not found.' });
    return;
  }
  const { title, description, priority, status } = req.body;
  if (title) task.title = title;
  if (description !== undefined) task.description = description;
  if (priority) task.priority = priority;
  if (status) task.status = status;
  task.updatedAt = new Date().toISOString();
  res.json(task);
});

// Delete task — with confirmation flow and dry-run support
app.delete('/tasks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (!tasks.has(id)) {
    res.status(404).json({ message: 'Task not found, nothing to delete.' });
    return;
  }

  if (req.dryRun) {
    const task = tasks.get(id);
    return res.json({ dryRun: true, wouldDelete: task });
  }

  tasks.delete(id);
  res.json({ message: 'Task deleted successfully.' });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Error envelope middleware (must be last)
app.use(errorEnvelope);

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Task API running on port ${PORT}`);
  });
}

module.exports = app;
