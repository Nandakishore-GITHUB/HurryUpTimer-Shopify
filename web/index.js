// web/index.js
import 'dotenv/config';
import express from 'express';
import { join } from 'path';
import { readFileSync } from 'fs';
import { connectDB } from './db.js';
import { widgetLimiter, adminLimiter } from './middleware/rateLimiter.js';
import timerRoutes    from './routes/timers.js';
import widgetRoutes   from './routes/widget.js';
import analyticsRoutes from './routes/analytics.js';
import shopify from './shopify.js';
import GDPRWebhookHandlers from './privacy.js';
import cors from 'cors';

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Global Middleware ────────────────────────────────────────────────────────
app.use(cors()); // Allow storefront widget and analytics to call the API

// ─── Shopify Auth Routes (must be BEFORE any session validation) ──────────────
// These routes handle the OAuth flow — they must be open/unauthenticated
app.get(shopify.config.auth.path, shopify.auth.begin());
app.get(
  shopify.config.auth.callbackPath,
  shopify.auth.callback(),
  shopify.redirectToShopifyOrAppRoot()
);

// ─── Shopify Webhooks (must be BEFORE json body parser) ───────────────────────
app.post(
  shopify.config.webhooks.path,
  shopify.processWebhooks({ webhookHandlers: GDPRWebhookHandlers })
);

app.use(express.json());

// ─── Request timing middleware (for debugging slow routes) ────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.path} → ${res.statusCode} [${ms}ms]`);
    if (ms > 200) {
      console.warn(`⚠️  SLOW: ${req.path} took ${ms}ms (target: <200ms)`);
    }
  });
  next();
});

// ─── Health check (public) ────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Widget route (public — storefront access, rate-limited) ─────────────────
// Widget is called from the storefront and does NOT need Shopify session auth
app.use('/api/widget', widgetLimiter, widgetRoutes);

// ─── Protected Admin API Routes ───────────────────────────────────────────────
// validateAuthenticatedSession is applied per-route, NOT globally, to avoid
// blocking /api/auth and /api/auth/callback
// These routes require Shopify admin authentication (Embedded App Context)
app.use('/api/timers',    adminLimiter, shopify.validateAuthenticatedSession(), timerRoutes);
// Analytics has both public (impression) and private (GET) routes
app.use('/api/analytics', adminLimiter, analyticsRoutes);

// ─── Global error handler ─────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Serve Embedded App frontend ─────────────────────────────────────────────
app.use(shopify.cspHeaders());

// Serve the index.html for any request that isn't handled by API/Auth routes.
// We explicitly EXCLUDE paths starting with /api to ensure missing endpoints
// return 404 instead of HTML.
app.get(/^(?!\/api).*/, shopify.ensureInstalledOnShop(), async (req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = join(process.cwd(), isProd ? 'public' : 'frontend');

  try {
    const indexHtml = readFileSync(join(distPath, 'index.html'), 'utf-8');
    res
      .status(200)
      .set('Content-Type', 'text/html')
      .send(indexHtml);
  } catch (e) {
    if (isProd) {
      res.status(500).send(e.message);
    } else {
      res.status(200).send('HurryUp Timer Dev: Waiting for Vite... (Refresh if stuck)');
    }
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────
async function start() {
  // Bind to port immediately so Shopify CLI tunnel doesn't time out
  const server = app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
  
  // Connect to DB in the background
  try {
    await connectDB();
  } catch (error) {
    console.error('Failed to connect to MongoDB, running without DB:', error.message);
  }

  return server;
}

// Only start the server automatically if we are not in a test environment
if (process.env.NODE_ENV !== 'test') {
  start();
}

export default app; // needed for supertest in tests
