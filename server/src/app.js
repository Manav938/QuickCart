import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import productRoutes from './routes/productRoutes.js';
import smartBasketRoutes from './routes/smartBasketRoutes.js';
import couponRoutes from './routes/couponRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import deliveryRoutes from './routes/deliveryRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { getCategories, getRecommendations } from './controllers/productController.js';
import { getStoreSettings } from './models/StoreSetting.js';
import { getDBStatus } from './config/db.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim());

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
          return cb(null, true);
        }
        return cb(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '4mb' }));
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      message: 'API is running',
      db: getDBStatus(),
    });
  });

  app.get('/api/settings/public', async (_req, res, next) => {
    try {
      const settings = await getStoreSettings();
      res.json({ success: true, settings });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/categories', getCategories);
  app.get('/api/recommendations', getRecommendations);
  app.use('/api/auth', authRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/smart-basket', smartBasketRoutes);
  app.use('/api/coupons', couponRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/delivery', deliveryRoutes);
  app.use('/api/admin', adminRoutes);

  const clientDist = path.resolve(__dirname, '../../client/dist');

  app.use(express.static(clientDist));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }

    res.sendFile(path.join(clientDist, 'index.html'));
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
