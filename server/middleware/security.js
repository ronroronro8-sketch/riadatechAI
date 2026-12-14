// Response policy permits the existing Google/OSM maps and fonts, not arbitrary scripts.
export function securityHeaders(req, res, next) {
  res.removeHeader('X-Powered-By');
  res.set({
    'Content-Security-Policy': "default-src 'self'; script-src 'self' https://maps.googleapis.com https://maps.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.openstreetmap.org; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://*.googleapis.com https://*.gstatic.com https://*.openstreetmap.org; worker-src 'self' blob:; frame-src https://www.google.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=()',
  });
  if (process.env.NODE_ENV === 'production') res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
}

// Per-process guard for the current single-instance service. Bounded storage and
// expired entries prevent attacker-controlled IPs from growing memory indefinitely.
export function rateLimit({ limit = 30, windowMs = 15 * 60 * 1000, maxKeys = 10000, clock = Date.now } = {}) {
  const entries = new Map();
  return (req, res, next) => {
    const now = clock();
    for (const [key, value] of entries) if (value.until <= now) entries.delete(key);
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const entry = entries.get(key) || { count: 0, until: now + windowMs };
    if ((!entries.has(key) && entries.size >= maxKeys) || ++entry.count > limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((entry.until - now) / 1000))));
      return res.status(429).json({ error: 'طلبات كثيرة. يرجى الانتظار ثم المحاولة. Too many requests. Please try again later.' });
    }
    entries.set(key, entry);
    next();
  };
}

export function validateAssistantMessage(req, res, next) {
  if (typeof req.body?.message !== 'string' || !req.body.message.trim() || req.body.message.length > 12000) {
    return res.status(400).json({ error: 'Message must contain between 1 and 12000 characters.' });
  }
  next();
}
