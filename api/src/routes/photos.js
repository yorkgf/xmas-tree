import { Router } from 'express';
import { config } from '../config.js';
import { getPhotos } from '../db.js';

export const photosRouter = Router();

// dataURL 白名单：只收 jpeg/png/webp/gif，base64 段字符合法
const DATA_URL_RE = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * GET /api/photos —— 照片墙列表（最早在前，布局稳定）
 * 返回 { photos: [{ _id, name, createdAt, dataUrl }] }
 */
photosRouter.get('/', async (req, res, next) => {
  try {
    const col = await getPhotos();
    const photos = await col
      .find({}, { projection: { name: 1, createdAt: 1, dataUrl: 1 } })
      .sort({ createdAt: 1 })
      .limit(config.limits.maxPhotos)
      .toArray();
    res.json({ photos });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/photos —— 上传一张照片
 * body: { name?: string, dataUrl: string }
 */
photosRouter.post('/', async (req, res, next) => {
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
