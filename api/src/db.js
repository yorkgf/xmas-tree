import { MongoClient } from 'mongodb';
import { config } from './config.js';

let client;
let connecting;

// 懒连接：失败不缓存（connecting 归 null），下一个请求重试——
// 与 ExamQuery/api/src/db.js 同一形状。
export async function connectDb() {
  if (client) return client;
  if (connecting) return connecting;

  connecting = (async () => {
    const c = new MongoClient(config.mongoUri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 15000,
      connectTimeoutMS: 10000,
    });
    await c.connect();
    client = c;
    console.log(`[db] MongoDB connected: ${config.dbName}`);
    return c;
  })();

  try {
    return await connecting;
  } catch (err) {
    connecting = null;
    throw err;
  }
}

export async function getPhotos() {
  const c = await connectDb();
  return c.db(config.dbName).collection(config.collection);
}

export async function closeDb() {
  if (!client) return;
  const c = client;
  client = null;
  connecting = null;
  await c.close();
}
