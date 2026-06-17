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

app.use(express.json());

// In-memory store
const tasks = new Map();
let nextId = 1;

// List tasks
app.get('/tasks', (req, res) => {
  const all = Array.from(tasks.values());
  res.json(all);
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

// Create task — no idempotency key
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

// Delete task — no confirmation, immediate deletion
app.delete('/tasks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (!tasks.has(id)) {
    res.status(404).json({ message: 'Task not found, nothing to delete.' });
    return;
  }
  tasks.delete(id);
  res.json({ message: 'Task deleted successfully.' });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Task API running on port ${PORT}`);
  });
}

module.exports = app;
