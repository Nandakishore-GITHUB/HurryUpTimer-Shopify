// web/routes/timers.js
import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import sanitizeHtml from 'sanitize-html';
import Timer from '../models/Timer.js';
import { getTimerStatus } from '../helpers/timerHelper.js';
import { getSessionShop } from '../helpers/sessionShop.js';

const router = Router();

// ─── Validation rules ──────────────────────────────────────────────────────

// Rules shared between create and update
const timerValidationRules = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: 100 }).withMessage('Name must be under 100 characters'),

  body('type')
    .isIn(['fixed', 'evergreen']).withMessage('Type must be fixed or evergreen'),

  body('startDate')
    .if(body('type').equals('fixed'))
    .notEmpty().withMessage('Start date required for fixed timers')
    .isISO8601().withMessage('Start date must be a valid date'),

  body('endDate')
    .if(body('type').equals('fixed'))
    .notEmpty().withMessage('End date required for fixed timers')
    .isISO8601().withMessage('End date must be a valid date')
    .custom((endDate, { req }) => {
      if (new Date(endDate) <= new Date(req.body.startDate)) {
        throw new Error('End date must be after start date');
      }
      return true;
    }),

  body('duration')
    .if(body('type').equals('evergreen'))
    .notEmpty().withMessage('Duration required for evergreen timers')
    .isInt({ min: 60000 }).withMessage('Duration must be at least 60000ms (1 minute)'),

  body('targeting')
    .isIn(['all', 'products', 'collections']).withMessage('Invalid targeting type'),

  body('targetIds')
    .optional()
    .isArray().withMessage('targetIds must be an array'),
];

// Helper: return validation errors as JSON
function handleValidationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  return null;
}

// ─── GET /api/timers ───────────────────────────────────────────────────────
// Returns all timers for the authenticated shop

router.get('/', async (req, res) => {
  try {
    const shopDomain = getSessionShop(res);
    if (!shopDomain) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const timers = await Timer.find({ shopDomain }).sort({ createdAt: -1 });

    // Add computed status to each timer before sending
    const timersWithStatus = timers.map((timer) => ({
      ...timer.toObject(),
      status: getTimerStatus(timer),
    }));

    res.json({ timers: timersWithStatus });
  } catch (err) {
    console.error('GET /timers error:', err);
    res.status(500).json({ error: 'Failed to fetch timers' });
  }
});

// ─── POST /api/timers ──────────────────────────────────────────────────────
// Creates a new timer

router.post('/', timerValidationRules, async (req, res) => {
  const validationError = handleValidationErrors(req, res);
  if (validationError) return;

  try {
    const shopDomain = getSessionShop(res);
    if (!shopDomain) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const {
      name, type, startDate, endDate,
      duration, targeting, targetIds, appearance,
    } = req.body;

    // Sanitize the custom text to prevent XSS
    const sanitizedText = appearance?.customText
      ? sanitizeHtml(appearance.customText, { allowedTags: [] })
      : 'Offer ends in:';

    const timer = new Timer({
      shopDomain,
      name: sanitizeHtml(name, { allowedTags: [] }),
      type,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate:   endDate   ? new Date(endDate)   : undefined,
      duration,
      targeting: targeting || 'all',
      targetIds: targetIds || [],
      appearance: {
        ...appearance,
        customText: sanitizedText,
      },
    });

    await timer.save();

    res.status(201).json({
      message: 'Timer created',
      timer: { ...timer.toObject(), status: getTimerStatus(timer) },
    });
  } catch (err) {
    console.error('POST /timers error:', err);
    res.status(500).json({ error: 'Failed to create timer' });
  }
});

// ─── PUT /api/timers/:id ───────────────────────────────────────────────────
// Updates an existing timer

router.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid timer ID'),
    ...timerValidationRules,
  ],
  async (req, res) => {
    const validationError = handleValidationErrors(req, res);
    if (validationError) return;

    try {
      const shopDomain = getSessionShop(res);
      if (!shopDomain) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const timer = await Timer.findOne({
        _id: req.params.id,
        shopDomain,
      });

      if (!timer) {
        return res.status(404).json({ error: 'Timer not found' });
      }

      // Update only the fields that were sent
      const allowedFields = [
        'name', 'type', 'startDate', 'endDate', 'duration',
        'targeting', 'targetIds', 'appearance', 'isActive',
      ];

      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
          timer[field] = req.body[field];
        }
      });

      // Re-sanitize customText if it was updated
      if (req.body.appearance?.customText) {
        timer.appearance.customText = sanitizeHtml(
          req.body.appearance.customText,
          { allowedTags: [] }
        );
      }

      await timer.save();

      res.json({
        message: 'Timer updated',
        timer: { ...timer.toObject(), status: getTimerStatus(timer) },
      });
    } catch (err) {
      console.error('PUT /timers/:id error:', err);
      res.status(500).json({ error: 'Failed to update timer' });
    }
  }
);

// ─── DELETE /api/timers/:id ────────────────────────────────────────────────

router.delete('/:id', async (req, res) => {
  try {
    const shopDomain = getSessionShop(res);
    if (!shopDomain) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const timer = await Timer.findOneAndDelete({
      _id: req.params.id,
      shopDomain,
    });

    if (!timer) {
      return res.status(404).json({ error: 'Timer not found' });
    }

    res.json({ message: 'Timer deleted' });
  } catch (err) {
    console.error('DELETE /timers/:id error:', err);
    res.status(500).json({ error: 'Failed to delete timer' });
  }
});

export default router;
