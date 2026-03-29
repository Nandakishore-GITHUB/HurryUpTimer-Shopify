// web/models/Analytics.js
import mongoose from 'mongoose';

const analyticsSchema = new mongoose.Schema({
  timerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Timer',
    required: true,
  },
  shopDomain: {
    type: String,
    required: true,
  },
  // Store date as YYYY-MM-DD string so we can group by day easily
  date: {
    type: String,
    required: true,
  },
  impressionCount: {
    type: Number,
    default: 0,
  },
});

// Unique index: one document per timer per day
// If we try to insert a duplicate, MongoDB will reject it
analyticsSchema.index({ timerId: 1, date: 1 }, { unique: true });

export default mongoose.model('Analytics', analyticsSchema);
