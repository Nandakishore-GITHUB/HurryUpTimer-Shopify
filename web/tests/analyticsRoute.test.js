// web/tests/analyticsRoute.test.js
import request   from 'supertest';
import mongoose  from 'mongoose';
import app       from '../index.js';
import Timer     from '../models/Timer.js';
import Analytics from '../models/Analytics.js';
import { connectDB } from '../db.js';

// Mock the Shopify session middleware to skip real auth
jest.mock('../shopify.js', () => ({
  config: {
    auth: { path: '/api/auth', callbackPath: '/api/auth/callback' },
    webhooks: { path: '/api/webhooks' },
  },
  processWebhooks: jest.fn(() => (req, res, next) => next()),
  validateAuthenticatedSession: jest.fn(() => (req, res, next) => {
    // Inject a dummy session for tests
    res.locals.shopify = { session: { shop: 'teststore.myshopify.com' } };
    next();
  }),
  redirectToShopifyOrAppRoot: jest.fn(() => (req, res, next) => next()),
  auth: { 
    begin:    jest.fn(() => (req, res, next) => next()), 
    callback: jest.fn(() => (req, res, next) => next()) 
  },
  ensureInstalledOnShop: jest.fn(() => (req, res, next) => next()),
  cspHeaders: jest.fn(() => (req, res, next) => next()),
}));

beforeAll(async () => {
  await connectDB();
});

afterEach(async () => {
  if (mongoose.connection.readyState !== 0) {
    await Timer.deleteMany({});
    await Analytics.deleteMany({});
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Test Suite: POST /api/analytics/impression
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/analytics/impression', () => {

  test('increments impression count on first call', async () => {
    const timer = await Timer.create({
      shopDomain:      'teststore.myshopify.com',
      name:            'Analytics Timer',
      type:            'evergreen',
      duration:        3600000,
      targeting:       'all',
      impressionCount: 0,
    });

    const res = await request(app)
      .post('/api/analytics/impression')
      .send({ timerId: timer._id, shopDomain: 'teststore.myshopify.com' })
      .expect(200);

    expect(res.body.ok).toBe(true);

    // Verify the Timer document was incremented
    const updated = await Timer.findById(timer._id);
    expect(updated.impressionCount).toBe(1);
  });

  test('increments count correctly on multiple calls', async () => {
    const timer = await Timer.create({
      shopDomain:      'teststore.myshopify.com',
      name:            'Popular Timer',
      type:            'evergreen',
      duration:        3600000,
      targeting:       'all',
      impressionCount: 0,
    });

    // Simulate 5 impressions
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/analytics/impression')
        .send({ timerId: timer._id, shopDomain: 'teststore.myshopify.com' });
    }

    const updated = await Timer.findById(timer._id);
    expect(updated.impressionCount).toBe(5);

    // Analytics daily record should also have count 5
    const today     = new Date().toISOString().slice(0, 10);
    const analytics = await Analytics.findOne({ timerId: timer._id, date: today });
    expect(analytics.impressionCount).toBe(5);
  });

  test('returns 400 when timerId is missing', async () => {
    await request(app)
      .post('/api/analytics/impression')
      .send({ shopDomain: 'teststore.myshopify.com' })
      .expect(400);
  });

  test('returns 400 when shopDomain is missing', async () => {
    await request(app)
      .post('/api/analytics/impression')
      .send({ timerId: new mongoose.Types.ObjectId() })
      .expect(400);
  });

  test('returns 400 when shopDomain does not match timer owner', async () => {
    const timer = await Timer.create({
      shopDomain:      'real-owner.myshopify.com',
      name:            'Timer',
      type:            'evergreen',
      duration:        3600000,
      targeting:       'all',
      impressionCount: 0,
    });

    await request(app)
      .post('/api/analytics/impression')
      .send({ timerId: timer._id, shopDomain: 'teststore.myshopify.com' })
      .expect(400);
  });

});

describe('GET /api/analytics/:timerId', () => {

  test('returns daily rows and total for the authenticated shop', async () => {
    const timer = await Timer.create({
      shopDomain:      'teststore.myshopify.com',
      name:            'Tracked',
      type:            'evergreen',
      duration:        3600000,
      targeting:       'all',
      impressionCount: 3,
    });

    const today = new Date().toISOString().slice(0, 10);
    await Analytics.create({
      timerId: timer._id,
      shopDomain: 'teststore.myshopify.com',
      date: today,
      impressionCount: 3,
    });

    const res = await request(app)
      .get(`/api/analytics/${timer._id}`)
      .expect(200);

    expect(res.body.totalImpressions).toBe(3);
    expect(res.body.daily.length).toBeGreaterThanOrEqual(1);
    expect(res.body.daily[0].date).toBe(today);
  });

  test('returns 404 when timer belongs to another shop', async () => {
    const timer = await Timer.create({
      shopDomain:      'other.myshopify.com',
      name:            'Other',
      type:            'evergreen',
      duration:        3600000,
      targeting:       'all',
    });

    await request(app)
      .get(`/api/analytics/${timer._id}`)
      .expect(404);
  });

});
