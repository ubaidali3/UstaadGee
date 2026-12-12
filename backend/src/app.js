// Builds the Express app (security middleware + API).
// Local: server.js starts it. Vercel: the default export below handles requests.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import api from './routes/api.js';
import { allowedOrigins, originGuard, checkSecrets } from './services/security.js';
import { runMigrations } from './services/migrate.js';

export function createApp() {
  const app = express();
  // Behind a reverse proxy (Vercel, Render, Nginx...) set TRUST_PROXY=1 so rate limits use the real client IP.
  if (process.env.TRUST_PROXY)
    app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: allowedOrigins(), credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(originGuard);
  app.use(cookieParser());
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please try again in a few minutes.' },
  });
  // Fetching new captcha pictures is cheap but must not be abused either.
  app.use(
    '/api/auth/captcha',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 100,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many captcha requests. Please wait a few minutes.' },
    })
  );
  for (const p of [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/2fa/verify',
    '/api/auth/2fa/resend',
  ])
    app.use(p, authLimiter);
  // Generic ceiling for everything else (scraping / flooding): 300 requests per minute per IP.
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      limit: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please slow down.' },
    })
  );
  // Uploads are expensive: 30 per 10 minutes per IP.
  app.use(
    '/api/media',
    rateLimit({
      windowMs: 10 * 60 * 1000,
      limit: 30,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many uploads. Try again later.' },
    })
  );
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api', api);
  // Last-resort error handler. Client mistakes (bad JSON, body too large) get their own 4xx; anything else is a
  // generic 500 so internal details are never leaked.
  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode;
    if (status >= 400 && status < 500) {
      const message = status === 413 ? 'Request body too large' : 'Invalid request';
      return res.status(status).json({ error: message });
    }
    console.error(err.message);
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}

// Vercel entry point. Local par server.js hi use hota hai.
let vercelApp;
let dbReady;

export default async function handler(req, res) {
  try {
    if (!vercelApp) {
      for (const key of ['MONGO_URI', 'JWT_SECRET', 'FRONTEND_URL'])
        if (!process.env[key]) throw new Error(`Missing ${key}`);
      checkSecrets();
      vercelApp = createApp();
    }
    dbReady ??= mongoose
      .connect(process.env.MONGO_URI)
      .then(() => runMigrations().catch((e) => console.error('Migration failed:', e.message)))
      .catch((e) => {
        dbReady = undefined;
        throw e;
      });
    await dbReady;
  } catch (e) {
    console.error(e.message);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'Server setup error' }));
  }
  return vercelApp(req, res);
}