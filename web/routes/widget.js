// web/routes/widget.js
import { Router } from 'express';
import Timer from '../models/Timer.js';
import { resolveTimerForProduct, getTimerStatus } from '../helpers/timerHelper.js';

const router = Router();

/**
 * GET /api/widget/:shopDomain/:productId
 *
 * Called by the Preact widget on every product page load.
 * Returns the active timer for this product, or null.
 *
 * Query params:
 *   collectionIds — comma-separated list of collection GIDs this product belongs to
 */
router.get('/:shopDomain/:productId', async (req, res) => {
  // Set cache headers — Cloudflare/CDN can cache this for 60 seconds
  // This massively reduces DB load on high-traffic stores
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=30');

  try {
    const { shopDomain, productId } = req.params;
    const collectionIds = req.query.collectionIds
      ? req.query.collectionIds.split(',')
      : [];

    // Fetch all active timers for this shop
    // The compound index (shopDomain + isActive) makes this fast
    const activeTimers = await Timer.find({
      shopDomain,
      isActive: true,
    }).lean(); // .lean() returns plain JS objects, faster than Mongoose docs

    // Filter to only actually-running timers (not scheduled/expired)
    const runningTimers = activeTimers.filter(
      (t) => getTimerStatus(t) === 'active'
    );

    // Find the best timer for this specific product
    const timer = resolveTimerForProduct(productId, collectionIds, runningTimers);

    if (!timer) {
      // No timer for this product — widget will hide itself
      return res.json({ timer: null });
    }

    // Return only what the widget needs — don't expose internal fields
    res.json({
      timer: {
        id:          timer._id,
        type:        timer.type,
        endDate:     timer.endDate,     // for fixed timers
        duration:    timer.duration,    // for evergreen timers
        appearance:  timer.appearance,
      },
    });
  } catch (err) {
    console.error('GET /widget error:', err);
    // Return null — the widget must never crash the storefront
    res.json({ timer: null });
  }
});

export default router;
