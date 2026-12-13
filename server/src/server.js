import 'dotenv/config';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB, disconnectDB } from './config/db.js';
import { seedDatabase } from './data/seedData.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5000;
let httpServer;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] ${signal} received. Closing HTTP server and MongoDB connection...`);
  const closeHttp = httpServer
    ? new Promise((resolve) => httpServer.close(() => resolve()))
    : Promise.resolve();
  try {
    await closeHttp;
    await disconnectDB();
  } catch (err) {
    console.error('[server] Shutdown error:', err);
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});

async function start() {
  try {
    await connectDB();
    await seedDatabase();

    const app = createApp();
    const server = http.createServer(app);
    httpServer = server;

    const io = new SocketIOServer(server, {
      cors: {
        origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
        methods: ['GET', 'POST', 'PATCH'],
      },
    });

    io.on('connection', (socket) => {
      socket.on('join:order', (orderId) => {
        if (orderId) {
          socket.join(`order:${orderId}`);
        }
      });
      socket.on('leave:order', (orderId) => {
        if (orderId) {
          socket.leave(`order:${orderId}`);
        }
      });
    });

    app.set('io', io);

    server.listen(PORT, () => {
      console.log(`[server] QuickCart API + Socket.IO listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[server] Fatal startup error:', err);
    process.exit(1);
  }
}

start();
