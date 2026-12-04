import { createApp } from './src/app.js';
import { connectDb } from './src/db.js';
import { config } from './src/config.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`[xmas-card-api] listening on port ${config.port}`);
});

connectDb().catch((err) => {
  console.error('[db] 启动时连接失败，将在请求时重试:', err.message);
});

const shutdown = async (signal) => {
  console.log(`[${signal}] 正在关闭…`);
  server.close();
  try {
    const c = await connectDb();
    await c.close();
  } catch { /* ignore */ }
  process.exit(0);
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
