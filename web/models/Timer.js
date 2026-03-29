// web/models/Timer.js
import mongoose from 'mongoose';

const timerSchema = new mongoose.Schema(
  {
    // Which shop owns this timer — this is how we isolate data per store
    shopDomain: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    // Human-readable name e.g. "Summer Sale Timer"
    name: {
      type: String,
      required: true,
      maxlength: 100,
      trim: true,
    },

    // "fixed" = specific start+end dates, same for all visitors
    // "evergreen" = starts when each visitor first lands, stored in their browser
    type: {
      type: String,
      enum: ['fixed', 'evergreen'],
      required: true,
    },

    // Only used for "fixed" timers
    startDate: {
      type: Date,
    },
    endDate: {
      type: Date,
    },

    // Only used for "evergreen" timers — how long in milliseconds
    // e.g. 30 minutes = 1800000
    duration: {
      type: Number,
      min: 60000, // minimum 1 minute
    },

    // Which products/collections show this timer
    // "all" = all products in the store
    // "products" = only specific product IDs
    // "collections" = only products in specific collection IDs
    targeting: {
      type: String,
      enum: ['all', 'products', 'collections'],
      default: 'all',
    },

    // Array of Shopify product or collection GIDs
    // e.g. ["gid://shopify/Product/123456789"]
    targetIds: {
      type: [String],
      default: [],
    },

    // Visual customization options
    appearance: {
      backgroundColor: { type: String, default: '#FF4444' },
      textColor:       { type: String, default: '#FFFFFF' },
      // where on the product page the timer appears
      position: {
        type: String,
        enum: ['above-title', 'below-title', 'above-button', 'below-button'],
        default: 'above-button',
      },
      // e.g. "Offer ends in:" — shown above the countdown
      customText: { type: String, maxlength: 100, default: 'Offer ends in:' },
    },

    // Whether the timer is active (merchant can pause/unpause)
    isActive: {
      type: Boolean,
      default: true,
    },

    // Running total of impressions (incremented by the widget)
    impressionCount: {
      type: Number,
      default: 0,
    },
  },
  {
    // Adds createdAt and updatedAt fields automatically
    timestamps: true,
  }
);

// This index is critical for performance on the widget endpoint
// When a shopper loads a product page, we search by shopDomain + isActive
timerSchema.index({ shopDomain: 1, isActive: 1 });

export default mongoose.model('Timer', timerSchema);
