import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.js';
import { seedDatabase } from './data/seedData.js';

async function run() {
  try {
    await connectDB();
    const result = await seedDatabase({ force: true });
    console.log('[seed] Done:', result);
  } catch (err) {
    console.error('[seed] Failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

run();
