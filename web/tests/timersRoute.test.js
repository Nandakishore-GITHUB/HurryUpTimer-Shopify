// web/tests/timersRoute.test.js
import request  from 'supertest';
import mongoose from 'mongoose';
import app      from '../index.js';
import Timer    from '../models/Timer.js';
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
    callback: jest.fn(() => (req, res, next) => next()),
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
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

describe('POST /api/timers', () => {

  const validFixedTimer = {
    shopDomain: 'teststore.myshopify.com',
    name:       'Summer Sale',
    type:       'fixed',
    startDate:  new Date(Date.now() + 3600000).toISOString(),
    endDate:    new Date(Date.now() + 86400000).toISOString(),
    targeting:  'all',
    targetIds:  [],
    appearance: {
      backgroundColor: '#FF4444',
      textColor:       '#FFFFFF',
      position:        'above-button',
      customText:      'Sale ends in:',
    },
  };

  test('creates a timer successfully with valid data', async () => {
    const res = await request(app)
      .post('/api/timers')
      .send(validFixedTimer)
      .expect(201);

    expect(res.body.timer).toBeDefined();
    expect(res.body.timer.name).toBe('Summer Sale');
    expect(res.body.timer.shopDomain).toBe('teststore.myshopify.com');
  });

  test('rejects timer when end date is before start date', async () => {
    const invalidTimer = {
      ...validFixedTimer,
      startDate: new Date(Date.now() + 86400000).toISOString(),
      endDate:   new Date(Date.now() + 3600000).toISOString(),
    };

    const res = await request(app)
      .post('/api/timers')
      .send(invalidTimer)
      .expect(400);

    expect(res.body.errors).toBeDefined();
    const errorMessages = res.body.errors.map((e) => e.msg);
    expect(errorMessages).toContain('End date must be after start date');
  });

  test('rejects timer when name is missing', async () => {
    const noName = { ...validFixedTimer };
    delete noName.name;

    const res = await request(app)
      .post('/api/timers')
      .send(noName)
      .expect(400);

    const errorMessages = res.body.errors.map((e) => e.msg);
    expect(errorMessages).toContain('Name is required');
  });

  test('rejects evergreen timer with duration under 60000ms', async () => {
    const invalidEvergreen = {
      shopDomain: 'teststore.myshopify.com',
      name:       'Evergreen Test',
      type:       'evergreen',
      duration:   30000,
      targeting:  'all',
    };

    const res = await request(app)
      .post('/api/timers')
      .send(invalidEvergreen)
      .expect(400);

    expect(res.body.errors).toBeDefined();
  });

  test('sanitizes XSS in customText field', async () => {
    const xssTimer = {
      ...validFixedTimer,
      appearance: {
        ...validFixedTimer.appearance,
        customText: '<script>alert("xss")</script>Offer ends in:',
      },
    };

    const res = await request(app)
      .post('/api/timers')
      .send(xssTimer)
      .expect(201);

    expect(res.body.timer.appearance.customText).not.toContain('<script>');
    expect(res.body.timer.appearance.customText).toContain('Offer ends in:');
  });

  test('uses session shop only and ignores shopDomain in body', async () => {
    const res = await request(app)
      .post('/api/timers')
      .send({
        ...validFixedTimer,
        shopDomain: 'evil-attacker.myshopify.com',
      })
      .expect(201);

    expect(res.body.timer.shopDomain).toBe('teststore.myshopify.com');
  });

});

describe('GET /api/timers', () => {

  test('returns all timers for the authenticated shop (session)', async () => {
    await Timer.create([
      {
        shopDomain: 'teststore.myshopify.com',
        name:       'Timer A',
        type:       'evergreen',
        duration:   3600000,
        targeting:  'all',
      },
      {
        shopDomain: 'teststore.myshopify.com',
        name:       'Timer B',
        type:       'evergreen',
        duration:   7200000,
        targeting:  'all',
      },
      {
        shopDomain: 'other-store.myshopify.com',
        name:       'Timer C',
        type:       'evergreen',
        duration:   3600000,
        targeting:  'all',
      },
    ]);

    const res = await request(app)
      .get('/api/timers')
      .expect(200);

    expect(res.body.timers).toHaveLength(2);
    res.body.timers.forEach((t) => {
      expect(t.shopDomain).toBe('teststore.myshopify.com');
    });
  });

  test('returns empty array when shop has no timers', async () => {
    const res = await request(app)
      .get('/api/timers')
      .expect(200);

    expect(res.body.timers).toHaveLength(0);
  });

});

describe('DELETE /api/timers/:id', () => {

  test('deletes a timer that belongs to the shop', async () => {
    const timer = await Timer.create({
      shopDomain: 'teststore.myshopify.com',
      name:       'To Be Deleted',
      type:       'evergreen',
      duration:   3600000,
      targeting:  'all',
    });

    await request(app)
      .delete(`/api/timers/${timer._id}`)
      .expect(200);

    const found = await Timer.findById(timer._id);
    expect(found).toBeNull();
  });

  test('returns 404 when timer belongs to a different shop', async () => {
    const timer = await Timer.create({
      shopDomain: 'real-owner.myshopify.com',
      name:       'Protected Timer',
      type:       'evergreen',
      duration:   3600000,
      targeting:  'all',
    });

    await request(app)
      .delete(`/api/timers/${timer._id}`)
      .expect(404);

    const found = await Timer.findById(timer._id);
    expect(found).not.toBeNull();
  });

});
