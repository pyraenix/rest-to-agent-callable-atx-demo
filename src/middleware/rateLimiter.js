/**
 * Rate limiting middleware using a fixed-window counter per IP.
 * 100 requests per 60-second window.
 */

const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 100;

const ipCounters = new Map();

function rateLimiter(req, res, next) {
  const ip = req.ip;
  const now = Date.now();

  let entry = ipCounters.get(ip);

  if (!entry || (now - entry.windowStart) >= WINDOW_MS) {
    entry = { count: 0, windowStart: now };
    ipCounters.set(ip, entry);
  }

  entry.count++;

  const resetTimestamp = Math.ceil((entry.windowStart + WINDOW_MS) / 1000);
  const remaining = Math.max(0, MAX_REQUESTS - entry.count);

  res.setHeader('RateLimit-Limit', String(MAX_REQUESTS));
  res.setHeader('RateLimit-Remaining', String(remaining));
  res.setHeader('RateLimit-Reset', String(resetTimestamp));

  if (entry.count > MAX_REQUESTS) {
    const msUntilReset = (entry.windowStart + WINDOW_MS) - now;
    const secondsUntilReset = Math.ceil(msUntilReset / 1000);

    res.setHeader('Retry-After', String(secondsUntilReset));

    const err = new Error('Rate limit exceeded');
    err.statusCode = 429;
    err.code = 'RATE_LIMITED';
    err.retryable = true;
    err.retryAfterMs = msUntilReset;
    return next(err);
  }

  next();
}

module.exports = rateLimiter;
