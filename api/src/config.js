import 'dotenv/config';

function requireEnv(name) {
  const value = (process.env[name] || '').trim();
  if (value) return value;
  console.error(`[config] 缺少必需的环境变量: ${name}`);
  process.exit(1);
}

export const config = {
  port: Number(process.env.PORT) || 9000,

  // 连接串只在 SCF 控制台配置（含账号密码，绝不进 git）
  mongoUri: requireEnv('MONGO_URI'),
  dbName: (process.env.DB_NAME || 'xmas').trim(),
  collection: (process.env.COLLECTION || 'photos').trim(),

  limits: {
    // 单张照片 dataURL 文本上限（客户端已压到 ≤1280px JPEG，约 0.2~0.8MB）
    maxPhotoChars: 4_000_000,
    // 照片墙总量上限，防滥用；满了之后拒绝新上传（要扩容改这里重新部署）
    maxPhotos: 300,
    // 限流：每 IP 15 分钟窗口
    rateWindowMs: 15 * 60 * 1000,
    rateMax: 300,
  },
};
