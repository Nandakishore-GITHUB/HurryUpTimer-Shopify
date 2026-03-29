// web/db.js
import mongoose from 'mongoose';

export async function connectDB() {
  // If already connected or connecting, don't try again
  if (mongoose.connection.readyState >= 1) return;

  const uri = (process.env.NODE_ENV === 'test' && process.env.MONGODB_TEST_URI)
    ? process.env.MONGODB_TEST_URI
    : (process.env.MONGODB_URI || 'mongodb://localhost:27017/countdown_app');

  try {
    await mongoose.connect(uri, {
      dbName: process.env.NODE_ENV === 'test' ? 'countdown_test' : 'countdown_app',
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅ MongoDB connected: ${mongoose.connection.name}`);
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    if (process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }
    throw error;
  }
}