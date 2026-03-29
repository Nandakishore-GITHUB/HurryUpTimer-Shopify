// /tmp/check-timers.js
import 'dotenv/config';
import mongoose from 'mongoose';
import Timer from '../web/models/Timer.js';

async function check() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');
    const timers = await Timer.find({ isActive: true });
    console.log(`Found ${timers.length} active timers:`);
    timers.forEach(t => {
      console.log(`- ${t.name} (${t.shopDomain}) Targeting: ${t.targeting}`);
      console.log(`  Target IDs: ${JSON.stringify(t.targetIds)}`);
      console.log(`  Type: ${t.type}, Appearance: ${JSON.stringify(t.appearance)}`);
    });
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

check();
