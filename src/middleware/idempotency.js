/**
 * Idempotency-Key middleware for POST requests.
 * Prevents duplicate resource creation when agents retry requests.
 */

const crypto = require('crypto');

const idempotencyStore = new Map();

// Cleanup entries older than 24 hours every 5 minutes
const CLEANUP_INTERVAL = 5 * 60 * 1000;
const MAX_AGE = 24 * 60 * 60 * 1000;

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of idempotencyStore) {
    if (now - entry.createdAt > MAX_AGE) {
      idempotencyStore.delete(key);
    }
  }
}, CLEANUP_INTERVAL);

if (cleanupTimer.unref) {
  cleanupTimer.unref();
}

function idempotency(req, res, next) {
  if (req.method !== 'POST') {
    return next();
  }

  const idempotencyKey = req.headers['idempotency-key'];

  if (!idempotencyKey) {
    const err = new Error('POST requests require an Idempotency-Key header');
    err.statusCode = 400;
    err.code = 'MISSING_IDEMPOTENCY_KEY';
    err.retryable = false;
    return next(err);
  }

  const payloadHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(req.body))
    .digest('hex');

  const existing = idempotencyStore.get(idempotencyKey);

  if (existing) {
    if (existing.payloadHash === payloadHash) {
      // Replay cached response
      return res.status(existing.statusCode).json(existing.responseBody);
    } else {
      // Conflict — same key, different payload
      const err = new Error('Idempotency key already used with a different payload');
      err.statusCode = 409;
      err.code = 'IDEMPOTENCY_CONFLICT';
      err.retryable = false;
      return next(err);
    }
  }

  // Intercept res.json to capture the response
  const originalJson = res.json.bind(res);
  res.json = function (body) {
    idempotencyStore.set(idempotencyKey, {
      payloadHash,
      statusCode: res.statusCode,
      responseBody: body,
      createdAt: Date.now()
    });
    return originalJson(body);
  };

  next();
}

module.exports = idempotency;
