/**
 * DELETE confirmation middleware.
 * Requires explicit confirmation or supports dry-run mode for safe agent interaction.
 */

function deleteConfirmation(req, res, next) {
  if (req.method !== 'DELETE') {
    return next();
  }

  // Allow dry-run mode
  if (req.query['dry-run'] === 'true') {
    req.dryRun = true;
    return next();
  }

  // Require confirmation header
  const confirmHeader = req.headers['x-confirm-destructive'];
  if (confirmHeader !== 'true') {
    const err = new Error('DELETE requires X-Confirm-Destructive: true header or ?dry-run=true');
    err.statusCode = 400;
    err.code = 'CONFIRMATION_REQUIRED';
    err.retryable = false;
    return next(err);
  }

  next();
}

module.exports = deleteConfirmation;
