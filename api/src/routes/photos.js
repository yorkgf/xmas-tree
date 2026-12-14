import { Router } from 'express';
import { ObjectId } from 'mongodb';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import { getPhotos } from '../db.js';

export const photosRouter = Router();

// dataURL 白名单：只收 jpeg/png/webp/gif，base64 段字符合法
const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

// 写接口单独限流，避免公开接口被单 IP 短时间刷满 300 张上限
const writeLimiter = rateLimit({
  windowMs: config.limits.rateWindowMs,
  max: config.limits.writeRateMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: '上传太频繁了，请稍后再试' },
});

/**
 * GET /api/photos —— 照片墙元数据列表（最早在前，布局稳定）
 * 不内联 dataUrl，避免触发 SCF Web 函数 6MB 单次响应体上限。
 * 返回 { photos: [{ _id, name, createdAt }], total, limit }
 */
photosRouter.get('/', async (req, res, next) => {
  try {
    const col = await getPhotos();
    const photos = await col
      .find({}, { projection: { name: 1, createdAt: 1 } })
      .sort({ createdAt: 1 })
      .limit(config.limits.maxPhotos)
      .toArray();
    res.set('Cache-Control', 'no-store');
    res.json({
      photos: photos.map((p) => ({
        _id: String(p._id),
        ...(p.name ? { name: p.name } : {}),
        createdAt: p.createdAt,
      })),
      total: photos.length,
      limit: config.limits.maxPhotos,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/photos/:id —— 返回单张照片原生二进制图片（可强缓存）
 */
photosRouter.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: '无效的照片 ID' });
    }
    const col = await getPhotos();
    const doc = await col.findOne(
      { _id: new ObjectId(id) },
      { projection: { dataUrl: 1 } }
    );
    if (!doc || typeof doc.dataUrl !== 'string') {
      return res.status(404).json({ error: '照片不存在' });
    }
    const m = DATA_URL_RE.exec(doc.dataUrl);
    if (!m) {
      return res.status(500).json({ error: '照片数据格式异常' });
    }
    const [, mime, b64] = m;
    const buf = Buffer.from(b64, 'base64');
    res.set({
      'Content-Type': mime,
      'Content-Length': String(buf.length),
      'Content-Disposition': 'inline',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/photos —— 上传一张照片
 * body: { name?: string, dataUrl: string }
 */
photosRouter.post('/', writeLimiter, async (req, res, next) => {
  try {
    const { name, dataUrl } = req.body || {};
    if (typeof dataUrl !== 'string' || !DATA_URL_RE.test(dataUrl)) {
      return res.status(400).json({ error: 'dataUrl 不是合法的图片 dataURL' });
    }
    if (dataUrl.length > config.limits.maxPhotoChars) {
      return res.status(413).json({ error: '照片太大，请换小一点的图' });
    }
    const cleanName =
      typeof name === 'string' ? name.trim().slice(0, 80) : '';

    const col = await getPhotos();
    const count = await col.countDocuments();
    if (count >= config.limits.maxPhotos) {
      return res.status(409).json({ error: '照片墙已满（' + count + ' 张），先联系管理员清理吧' });
    }

    const doc = { dataUrl, createdAt: new Date() };
    if (cleanName) doc.name = cleanName;
    const r = await col.insertOne(doc);
    res.status(201).json({ _id: String(r.insertedId), createdAt: doc.createdAt });
  } catch (err) {
    next(err);
  }
});

// 刻意不提供 DELETE：公开接口不给删除能力，清理照片请直接操作 MongoDB（xmas.photos）。
