export function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  next();
}

export function createRateLimiter({ windowMs = 60000, max = 180 } = {}) {
  const buckets = new Map();

  // Periodic cleanup to keep memory bounded.
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (now - entry.start > windowMs) buckets.delete(key);
    }
  }, windowMs);
  cleanup.unref?.();

  return function rateLimit(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(ip);

    if (!existing || now - existing.start > windowMs) {
      buckets.set(ip, { start: now, count: 1 });
      return next();
    }

    existing.count += 1;
    if (existing.count > max) {
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }
    return next();
  };
}

// eslint-disable-next-line no-unused-vars
export function safeErrorHandler(err, _req, res, _next) {
  // Never log prompt bodies or private request payloads.
  const status = err?.status || err?.statusCode || 500;
  const message = status >= 500 ? 'Internal server error.' : err?.message || 'Request failed.';
  if (res.headersSent) return;
  res.status(status).json({ error: message });
}
