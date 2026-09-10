// src/middlewares/rateLimit.js

/**
 * Rate limiter sederhana berbasis in-memory sliding window, per IP + route.
 * Cukup untuk backend single-instance seperti ini — kalau nanti di-deploy
 * multi-instance, ganti dengan store bersama (mis. Redis).
 */
function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map(); // key -> array of timestamps (ms)

  // Bersihkan entri basi tiap beberapa menit biar Map tidak membengkak terus
  setInterval(
    () => {
      const cutoff = Date.now() - windowMs;
      for (const [key, timestamps] of hits.entries()) {
        const fresh = timestamps.filter((t) => t > cutoff);
        if (fresh.length === 0) hits.delete(key);
        else hits.set(key, fresh);
      }
    },
    Math.min(windowMs, 5 * 60 * 1000),
  ).unref();

  return (req, res, next) => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const windowStart = now - windowMs;
    const timestamps = (hits.get(key) || []).filter((t) => t > windowStart);

    if (timestamps.length >= max) {
      const retryAfterSec = Math.ceil((timestamps[0] + windowMs - now) / 1000);
      res.set("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        error:
          message || "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.",
      });
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    next();
  };
}

module.exports = { createRateLimiter };
