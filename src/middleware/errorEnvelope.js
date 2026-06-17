/**
 * Structured error envelope middleware.
 * Returns machine-readable error responses for AI agents.
 */

function errorEnvelope(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || err.status || 500;
  let code = 'INTERNAL_ERROR';
  let retryable = true;
  let retryAfterMs = 5000;

  if (err.code) {
    code = err.code;
    retryable = err.retryable !== undefined ? err.retryable : false;
    retryAfterMs = err.retryAfterMs || null;
  } else if (statusCode === 400) {
    code = 'VALIDATION_ERROR';
    retryable = false;
    retryAfterMs = null;
  } else if (statusCode === 404) {
    code = 'NOT_FOUND';
    retryable = false;
    retryAfterMs = null;
  } else if (statusCode === 429) {
    code = 'RATE_LIMITED';
    retryable = true;
    retryAfterMs = err.retryAfterMs || 1000;
  } else if (statusCode === 409) {
    code = 'IDEMPOTENCY_CONFLICT';
    retryable = false;
    retryAfterMs = null;
  }

  const envelope = {
    error: {
      code,
      message: err.message || 'An unexpected error occurred',
      retryable
    }
  };

  if (retryAfterMs !== null) {
    envelope.error.retryAfterMs = retryAfterMs;
  }

  res.status(statusCode).json(envelope);
}

module.exports = errorEnvelope;
