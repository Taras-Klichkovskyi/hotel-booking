import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import fs from 'node:fs';
import path from 'node:path';
import authRoutes from './routes/auth.js';
import roomRoutes from './routes/rooms.js';
import bookingRoutes from './routes/bookings.js';
import adminRoutes from './routes/admin.js';
import messageRoutes from './routes/messages.js';
import { notFoundApi, errorHandler } from './middleware/errors.js';
import { CLIENT_DIST } from './config.js';
import { db } from './services/db.js';

export function createApp({ logging = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));
  if (logging) app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', storage: db.kind, time: new Date().toISOString() }));
  app.use('/api/auth', authRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/messages', messageRoutes);
  app.use('/api', notFoundApi);

  // У продакшн-режимі сервер віддає зібраний React-клієнт (SPA).
  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
