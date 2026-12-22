import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createRateLimiter,
  safeErrorHandler,
  securityHeaders,
} from './middleware/securityMiddleware.js';
import { requirePairedDeviceForRemote } from './middleware/authMiddleware.js';
import { getDatabaseStatus, initDatabase } from './database/store.js';
import ollamaRoutes from './routes/ollamaRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import ragRoutes from './routes/ragRoutes.js';
import voiceRoutes from './routes/voiceRoutes.js';
import comfyRoutes from './routes/comfyRoutes.js';
import privacyRoutes from './routes/privacyRoutes.js';
import pairingRoutes from './routes/pairingRoutes.js';
import pluginRoutes from './routes/pluginRoutes.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const lanEnabled = process.env.ENABLE_LAN_HOST === 'true';
const bindHost = lanEnabled ? '0.0.0.0' : '127.0.0.1';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const extraOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = [...new Set([...defaultOrigins, ...extraOrigins])];

app.disable('x-powered-by');
app.use(securityHeaders);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (lanEnabled) {
        try {
          const host = new URL(origin).hostname;
          if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(host)) {
            return callback(null, true);
          }
        } catch {
          return callback(null, false);
        }
      }
      return callback(null, false);
    },
  }),
);
app.use('/api', createRateLimiter({ windowMs: 60000, max: 300 }));
app.use(express.json({ limit: '25mb' }));
app.use('/api', requirePairedDeviceForRemote);

app.use('/api/ollama', ollamaRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/rag', ragRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/comfy', comfyRoutes);
app.use('/api/privacy', privacyRoutes);
app.use('/api/pairing', pairingRoutes);
app.use('/api/plugins', pluginRoutes);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'offline-ai-studio',
    lanHostEnabled: lanEnabled,
    database: getDatabaseStatus(),
  });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.resolve(__dirname, '../dist')));
  // Express 5 uses path-to-regexp v8 where '*' is invalid; '/{*splat}' matches SPA routes.
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.resolve(__dirname, '../dist/index.html'));
  });
}

app.use(safeErrorHandler);

async function startServer() {
  await initDatabase();
  app.listen(port, bindHost, () => {
    console.log(
      `Offline AI Studio server listening on http://${bindHost}:${port} (${
        lanEnabled ? 'LAN host ENABLED — Bearer auth required for remote clients' : 'loopback only'
      })`,
    );
  });
}

startServer();
