import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, db } from './db.js';
import authRoutes from './routes/auth.js';
import jobsRoutes from './routes/jobs.js';
import applicationsRoutes from './routes/applications.js';
import savedJobsRoutes from './routes/savedJobs.js';
import contactRoutes from './routes/contact.js';
import portfolioRoutes from './routes/portfolio.js';
import { syncExternalJobs } from './externalJobs.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Restrictive CORS configuration: explicit allowlist in production, localhost origins in dev
const defaultAllowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
];
const envOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : [];
const allowedOrigins = new Set([...defaultAllowedOrigins, ...envOrigins]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked origin: ${origin}`));
    },
    credentials: true
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize SQLite database schema and seed defaults
initDatabase();

// Health Check & System Status Endpoint
app.get('/api/health', (req, res) => {
  try {
    const stats = {
      status: 'healthy',
      service: 'CareerConnect Express REST API',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database: {
        users: db.prepare('SELECT COUNT(*) as c FROM users').get().c,
        jobs: db.prepare('SELECT COUNT(*) as c FROM jobs').get().c,
        applications: db.prepare('SELECT COUNT(*) as c FROM applications').get().c,
        savedJobs: db.prepare('SELECT COUNT(*) as c FROM saved_jobs').get().c,
        inquiries: db.prepare('SELECT COUNT(*) as c FROM contact_inquiries').get().c
      }
    };
    return res.json(stats);
  } catch {
    return res.status(500).json({
      status: 'unhealthy',
      service: 'CareerConnect Express REST API',
      message: 'Database health check failed.'
    });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api/saved-jobs', savedJobsRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/portfolio', portfolioRoutes);

// 404 Catch-All for API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.method} ${req.originalUrl} does not exist.`
  });
});

// Production SPA Static Serving & Direct URL Navigation Fallback
const distDir = path.resolve(__dirname, '..', 'dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global Error Handler (handles malformed JSON and CORS errors cleanly)
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request payload.'
    });
  }
  if (err?.message?.startsWith('CORS policy blocked')) {
    return res.status(403).json({
      success: false,
      message: err.message
    });
  }
  console.error('[CareerConnect Uncaught Server Error]', err?.message || err);
  return res.status(500).json({
    success: false,
    message: 'An unexpected internal server error occurred.'
  });
});

// Start listening only when executed directly
const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution && process.env.NODE_ENV !== 'test') {
  app.listen(PORT, async () => {
    console.log(`[CareerConnect Server] Listening on http://localhost:${PORT}`);
    console.log(`[CareerConnect Server] Environment: ${process.env.NODE_ENV || 'development'}`);

    try {
      const syncRes = await syncExternalJobs();
      console.log(`[CareerConnect Server] External job board sync completed: +${syncRes.totalSynced} live jobs ingested.`);
    } catch (err) {
      console.warn('[CareerConnect Server] Initial external job board sync warning:', err.message);
    }
  });
}

export default app;
