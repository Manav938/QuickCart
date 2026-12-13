import 'dotenv/config';
import { connectDB, disconnectDB, getDBStatus } from './config/db.js';
import { Product } from './models/Product.js';
import { Order } from './models/Order.js';
import { User } from './models/User.js';

async function check() {
  try {
    await connectDB();
    const [products, orders, users] = await Promise.all([
      Product.countDocuments(),
      Order.countDocuments(),
      User.countDocuments(),
    ]);
    console.log('[db:check] Status:', getDBStatus());
    console.log(`[db:check] Counts => Products: ${products}, Orders: ${orders}, Users: ${users}`);
  } catch (err) {
    console.error('[db:check] Error:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

check();
