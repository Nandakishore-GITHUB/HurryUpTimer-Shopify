// web/tests/timerHelper.test.js
import {
  getTimerStatus,
  computeEvergreenRemaining,
  resolveTimerForProduct,
  msToCountdown,
  getTodayString,
} from '../helpers/timerHelper.js';

// ─────────────────────────────────────────────────────────────────────────────
// Test 1: getTimerStatus
// ─────────────────────────────────────────────────────────────────────────────

describe('getTimerStatus', () => {

  test('returns "scheduled" when start date is in the future', () => {
    const timer = {
      type:      'fixed',
      startDate: new Date(Date.now() + 86400000),   // tomorrow
      endDate:   new Date(Date.now() + 172800000),  // day after
    };
    expect(getTimerStatus(timer)).toBe('scheduled');
  });

  test('returns "active" when now is between start and end date', () => {
    const timer = {
      type:      'fixed',
      startDate: new Date(Date.now() - 3600000),  // 1 hour ago
      endDate:   new Date(Date.now() + 3600000),  // 1 hour from now
    };
    expect(getTimerStatus(timer)).toBe('active');
  });

  test('returns "expired" when end date has already passed', () => {
    const timer = {
      type:      'fixed',
      startDate: new Date(Date.now() - 172800000), // 2 days ago
      endDate:   new Date(Date.now() - 86400000),  // yesterday
    };
    expect(getTimerStatus(timer)).toBe('expired');
  });

  test('returns "active" for evergreen timer when isActive is true', () => {
    const timer = { type: 'evergreen', isActive: true };
    expect(getTimerStatus(timer)).toBe('active');
  });

  test('returns "paused" for evergreen timer when isActive is false', () => {
    const timer = { type: 'evergreen', isActive: false };
    expect(getTimerStatus(timer)).toBe('paused');
  });

  test('returns "invalid" when fixed timer has no dates', () => {
    const timer = { type: 'fixed' };
    expect(getTimerStatus(timer)).toBe('invalid');
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Test 2: computeEvergreenRemaining
// ─────────────────────────────────────────────────────────────────────────────

describe('computeEvergreenRemaining', () => {

  test('returns correct remaining ms when session started 5 minutes ago', () => {
    const duration     = 30 * 60 * 1000;          // 30 minutes
    const sessionStart = Date.now() - 5 * 60 * 1000; // 5 minutes ago
    const remaining    = computeEvergreenRemaining(sessionStart, duration);

    // Should be ~25 minutes (within a 1-second tolerance for test speed)
    expect(remaining).toBeGreaterThan(24 * 60 * 1000);
    expect(remaining).toBeLessThanOrEqual(25 * 60 * 1000 + 1000);
  });

  test('returns 0 when session duration has fully elapsed', () => {
    const duration     = 10 * 60 * 1000;           // 10 minutes
    const sessionStart = Date.now() - 20 * 60 * 1000; // 20 minutes ago
    expect(computeEvergreenRemaining(sessionStart, duration)).toBe(0);
  });

  test('never returns a negative number', () => {
    const duration     = 1000;          // 1 second
    const sessionStart = Date.now() - 999999; // way in the past
    expect(computeEvergreenRemaining(sessionStart, duration)).toBeGreaterThanOrEqual(0);
  });

  test('returns full duration when session just started', () => {
    const duration     = 60 * 60 * 1000; // 1 hour
    const sessionStart = Date.now();
    const remaining    = computeEvergreenRemaining(sessionStart, duration);
    // Allow 100ms tolerance for test execution time
    expect(remaining).toBeGreaterThan(duration - 100);
    expect(remaining).toBeLessThanOrEqual(duration);
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Test 3: resolveTimerForProduct
// ─────────────────────────────────────────────────────────────────────────────

describe('resolveTimerForProduct', () => {

  // Reusable set of timers covering all three targeting types
  const timers = [
    { _id: 'timer-all',        targeting: 'all',         targetIds: [] },
    { _id: 'timer-collection', targeting: 'collections', targetIds: ['col-999'] },
    { _id: 'timer-product',    targeting: 'products',    targetIds: ['prod-123'] },
  ];

  test('returns product-specific timer (highest priority)', () => {
    const result = resolveTimerForProduct('prod-123', ['col-999'], timers);
    expect(result._id).toBe('timer-product');
  });

  test('returns collection timer when product matches collection', () => {
    // prod-456 has no direct timer, but belongs to col-999
    const result = resolveTimerForProduct('prod-456', ['col-999'], timers);
    expect(result._id).toBe('timer-collection');
  });

  test('falls back to "all" timer when no specific match', () => {
    // prod-789 has no direct match and no matching collections
    const result = resolveTimerForProduct('prod-789', [], timers);
    expect(result._id).toBe('timer-all');
  });

  test('returns null when timer list is empty', () => {
    const result = resolveTimerForProduct('prod-123', [], []);
    expect(result).toBeNull();
  });

  test('returns null when no timer matches product or collections', () => {
    const specificTimers = [
      { _id: 'timer-product', targeting: 'products', targetIds: ['prod-999'] },
    ];
    const result = resolveTimerForProduct('prod-123', [], specificTimers);
    expect(result).toBeNull();
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Test 4: msToCountdown
// ─────────────────────────────────────────────────────────────────────────────

describe('msToCountdown', () => {

  test('correctly converts 90 minutes to 1h 30m 0s', () => {
    const result = msToCountdown(90 * 60 * 1000);
    expect(result).toEqual({ days: 0, hours: 1, minutes: 30, seconds: 0 });
  });

  test('correctly converts 1 day + 2 hours', () => {
    const result = msToCountdown((24 + 2) * 60 * 60 * 1000);
    expect(result).toEqual({ days: 1, hours: 2, minutes: 0, seconds: 0 });
  });

  test('correctly converts 59 seconds', () => {
    const result = msToCountdown(59000);
    expect(result).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 59 });
  });

  test('returns all zeros for 0ms', () => {
    expect(msToCountdown(0)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });

  test('returns all zeros for negative values', () => {
    expect(msToCountdown(-5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Test 5: getTodayString
// ─────────────────────────────────────────────────────────────────────────────

describe('getTodayString', () => {

  test('returns a string in YYYY-MM-DD format', () => {
    const result = getTodayString();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('matches today\'s actual date', () => {
    const result   = getTodayString();
    const expected = new Date().toISOString().slice(0, 10);
    expect(result).toBe(expected);
  });

});