// web/routes/analytics.js
import { Router } from 'express';
import Analytics from '../models/Analytics.js';
import Timer from '../models/Timer.js';
import shopify from '../shopify.js';
import { getTodayString } from '../helpers/timerHelper.js';
import { getSessionShop } from '../helpers/sessionShop.js';

const router = Router();

/**
 * POST /api/analytics/impression
 * Called by the widget each time a timer is shown to a visitor.
 */
router.post('/impression', async (req, res) => {
  try {
    const { timerId, shopDomain } = req.body;

    if (!timerId || !shopDomain) {
      return res.status(400).json({ error: 'timerId and shopDomain required' });
    }

    const timerDoc = await Timer.findById(timerId).lean();
    if (!timerDoc || timerDoc.shopDomain !== shopDomain) {
      return res.status(400).json({ error: 'Invalid timer or shop' });
    }

    const today = getTodayString();

    // $inc atomically increments the count, $setOnInsert creates the
    // document if it doesn't exist yet — all in one DB operation
    await Analytics.findOneAndUpdate(
      { timerId, date: today },
      {
        $inc: { impressionCount: 1 },
        $setOnInsert: { shopDomain, timerId, date: today },
      },
      { upsert: true, new: true }
    );

    // Also increment the running total on the Timer itself
    await Timer.findByIdAndUpdate(timerId, {
      $inc: { impressionCount: 1 },
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('POST /analytics/impression error:', err);
    res.status(500).json({ error: 'Failed to record impression' });
  }
});

/**
 * GET /api/analytics/:timerId
 * Returns daily impression data for a single timer.
 * Requires Shopify admin authentication.
 */
router.get('/:timerId', shopify.validateAuthenticatedSession(), async (req, res) => {
  try {
    const shopDomain = getSessionShop(res);
    if (!shopDomain) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const timer = await Timer.findOne({
      _id: req.params.timerId,
      shopDomain,
    });

    if (!timer) {
      return res.status(404).json({ error: 'Timer not found' });
    }

    // Last 30 days of data
    const records = await Analytics.find({ timerId: req.params.timerId })
      .sort({ date: -1 })
      .limit(30);

    res.json({
      totalImpressions: timer.impressionCount,
      daily: records,
    });
  } catch (err) {
    console.error('GET /analytics/:timerId error:', err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

export default router;
