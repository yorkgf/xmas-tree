import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { connectDb } from './db.js';
import { photosRouter } from './routes/photos.js';

const LOCAL_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (LOCAL_ORIGIN_RE.test(origin)) return true;
  return config.corsOrigins.includes(origin);
}

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  // 允许跨源页面以 <img> / WebGL Texture 形式加载 /api/photos/:id 图片资源
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  // 照片是 base64 dataURL，body 上限放到 8mb（路由里还有逐张的字符数上限）
  app.use(express.json({ limit: '8mb' }));
  app.use(
    cors({
      origin(origin, cb) {
        cb(null, isAllowedOrigin(origin));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
    })
  );

  // 读操作宽限流：一个教室共用公网出口 IP，多人并发拉单张照片不应被误伤
  const readLimiter = rateLimit({
    windowMs: config.limits.rateWindowMs,
    max: config.limits.readRateMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: '请求过于频繁，请稍后再试' },
  });

  app.get('/', (_req, res) =>
    res.json({ service: 'xmas-card-api', status: 'ok' })
  );
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // /api 先确保数据库连得上；连不上 503（语义化错误，不崩进程）
  app.use('/api', readLimiter, async (req, res, next) => {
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

  // 统一错误处理（如 body 超限 / 非法 JSON）
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: '照片太大，请换小一点的图' });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: '请求体 JSON 格式错误' });
    }
    console.error('[api] 未处理错误:', err);
    return res.status(500).json({ error: '服务器开小差了，请稍后重试' });
  });

  return app;
}
