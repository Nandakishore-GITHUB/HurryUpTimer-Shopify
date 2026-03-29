// web/models/Store.js
import mongoose from 'mongoose';

const storeSchema = new mongoose.Schema(
  {
    // e.g. "mystore.myshopify.com" — unique per store
    shopDomain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    // The OAuth access token Shopify gives you after install
    accessToken: {
      type: String,
      required: true,
    },
    installedAt: {
      type: Date,
      default: Date.now,
    },
  }
);

// Index makes lookups by shopDomain very fast
storeSchema.index({ shopDomain: 1 });

export default mongoose.model('Store', storeSchema);