// web/middleware/rateLimiter.js
import rateLimit from 'express-rate-limit';

// Applied to the widget endpoint — this gets hit by every storefront visitor
export const widgetLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 minute window
  max: 100,             // max 100 requests per IP per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please try again in a minute.',
  },
});

// Applied to admin CRUD endpoints — more lenient
export const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests.',
  },
});
