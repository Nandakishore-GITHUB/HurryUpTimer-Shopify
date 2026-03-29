// web/helpers/timerHelper.js

/**
 * Given a timer object, returns its current status.
 * Used in the admin dashboard to show Active / Scheduled / Expired badges.
 */
export function getTimerStatus(timer) {
  const now = new Date();

  if (timer.type === 'evergreen') {
    // Evergreen timers are always "active" if isActive is true
    // They don't have start/end dates
    return timer.isActive ? 'active' : 'paused';
  }

  if (!timer.startDate || !timer.endDate) return 'invalid';

  if (now < new Date(timer.startDate)) return 'scheduled';
  if (now > new Date(timer.endDate))   return 'expired';
  return 'active';
}

/**
 * For evergreen timers: given when the session started and how long
 * the timer should last, returns how many milliseconds are remaining.
 * Returns 0 if the timer has expired.
 */
export function computeEvergreenRemaining(sessionStartMs, durationMs) {
  const elapsed  = Date.now() - sessionStartMs;
  const remaining = durationMs - elapsed;
  return Math.max(0, remaining);
}

/**
 * Given a productId, its collection IDs, and all active timers for a shop,
 * returns the BEST matching timer. Priority:
 *   1. Timer targeting this specific product ("products")
 *   2. Timer targeting a collection this product belongs to ("collections")
 *   3. Timer targeting all products ("all")
 *   4. null if no match
 */
export function resolveTimerForProduct(productId, collectionIds = [], timers = []) {
  // Normalize IDs to strings for comparison
  const pIdStr = String(productId);
  const cIdsStr = (Array.isArray(collectionIds) ? collectionIds : []).map(String);

  // Helper to check if a targetId (which might be a GID) matches a pure ID
  const matchesId = (targetId, pureId) => {
    if (!targetId || !pureId) return false;
    if (targetId === pureId) return true;
    if (targetId.endsWith(`/${pureId}`)) return true;
    return false;
  };

  // Check for a direct product match first (highest priority)
  const productTimer = timers.find(
    (t) =>
      t.targeting === 'products' &&
      t.targetIds.some((tid) => matchesId(tid, pIdStr))
  );
  if (productTimer) return productTimer;

  // Check for a collection match second
  const collectionTimer = timers.find(
    (t) =>
      t.targeting === 'collections' &&
      t.targetIds.some((tid) => cIdsStr.some((cid) => matchesId(tid, cid)))
  );
  if (collectionTimer) return collectionTimer;

  // Fall back to "all products" timer
  const allTimer = timers.find((t) => t.targeting === 'all');
  return allTimer || null;
}

/**
 * Converts milliseconds into { days, hours, minutes, seconds }
 * Used by the widget to display the countdown.
 */
export function msToCountdown(ms) {
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };

  const totalSeconds = Math.floor(ms / 1000);
  const days         = Math.floor(totalSeconds / 86400);
  const hours        = Math.floor((totalSeconds % 86400) / 3600);
  const minutes      = Math.floor((totalSeconds % 3600) / 60);
  const seconds      = totalSeconds % 60;

  return { days, hours, minutes, seconds };
}

/**
 * Returns today's date as a YYYY-MM-DD string.
 * Used as the key for daily analytics records.
 */
export function getTodayString() {
  return new Date().toISOString().slice(0, 10);
}
