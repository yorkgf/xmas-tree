import 'dotenv/config';

function requireEnv(name) {
  const value = (process.env[name] || '').trim();
  if (value) return value;
  console.error(`[config] 缺少必需的环境变量: ${name}`);
  process.exit(1);
}

const DEFAULT_CORS_ORIGINS = [
  'https://syllabus.fenggao-digital-garden.online',
  'https://fenggao-digital-garden.online',
];

function parseCorsOrigins() {
  const raw = (process.env.CORS_ORIGINS || '').trim();
  if (!raw) return DEFAULT_CORS_ORIGINS;
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export const config = {
  port: Number(process.env.PORT) || 9000,

  // 连接串只在 SCF 控制台配置（含账号密码，绝不进 git）
  mongoUri: requireEnv('MONGO_URI'),
  dbName: (process.env.DB_NAME || 'xmas').trim(),
  collection: (process.env.COLLECTION || 'photos').trim(),

  corsOrigins: parseCorsOrigins(),

  limits: {
    // 单张照片 dataURL 文本上限（客户端已压到 ≤960px JPEG，约 0.08~0.3MB）
    maxPhotoChars: 4_000_000,
    // 照片墙总量上限，防滥用；满了之后拒绝新上传（要扩容改这里重新部署）
    maxPhotos: 300,
    // 限流窗口：15 分钟
    rateWindowMs: 15 * 60 * 1000,
    // 读接口限流：单 IP 15 分钟（教室同出口 IP 多人并发拉单张图，需足够宽裕）
    readRateMax: 5000,
    // 写接口限流：单 IP 15 分钟最多上传 40 张，防刷爆照片墙
    writeRateMax: 40,
  },
};
