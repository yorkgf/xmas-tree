import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { connectDb } from './db.js';
import { photosRouter } from './routes/photos.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  // 照片是 base64 dataURL，body 上限放到 8mb（路由里还有逐张的字符数上限）
  app.use(express.json({ limit: '8mb' }));
  app.use(cors({ origin: true }));

  app.use(
    rateLimit({
      windowMs: config.limits.rateWindowMs,
      max: config.limits.rateMax,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: '请求过于频繁，请稍后再试' },
    })
  );

  app.get('/', (_req, res) =>
    res.json({ service: 'xmas-card-api', status: 'ok' })
  );
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // /api 先确保数据库连得上；连不上 503（语义化错误，不崩进程）
  app.use('/api', async (req, res, next) => {
    try {
      await connectDb();
      return next();
    } catch (err) {
      console.error('[db] 连接失败:', err.message);
      return res.status(503).json({ error: '数据库暂时无法连接，请稍后重试' });
    }
  });

  app.use('/api/photos', photosRouter);

  // 其余路径 404（本服务没有页面，也没有 SPA fallback）
  app.use((req, res) => res.status(404).json({ error: 'not found' }));

  return app;
}
