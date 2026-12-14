# 圣诞卡照片墙 API 部署指南（SCF Web 函数）

前端页面：`my-static-site` 仓库的 `christmas/index.html`（EdgeOne Pages 自动部署）。
本服务只做照片持久化：`GET /api/photos`（元数据列表）、`GET /api/photos/:id`（单张二进制图）、`POST /api/photos`（上传），数据落在轻量服务器 MongoDB 的 `xmas.photos`。

## 控制台部署（默认路径，约 5 分钟）

1. `./build-zip.sh` 生成 `xmas-card-api-scf-YYYYMMDD.zip`
2. 腾讯云控制台 → 云函数 → 新建函数：
   - 创建方式：**从头开始**（或空白函数）
   - 函数类型：**Web 函数**；地域：**上海**；运行环境：**Node.js 18.15**
   - 函数名：`xmas-card-api`（随意，建议带 xmas 好认）
   - 提交方法：上传 zip，上传第 1 步的产物（scf_bootstrap 在包根，Web 函数自动用它启动）
3. 函数配置 → 环境变量：
   - `MONGO_URI` = 服务器上的现成连接串：`ssh lighthouse sudo cat /root/.xmas-mongo-uri`
     （`mongodb://xmas:…@10.0.16.11:27017/xmas?authSource=xmas`，**内部地址**，勿改回公网）
   - `DB_NAME` = `xmas`（不配也行，代码默认就是 xmas）
4. 函数配置 → 私有网络：与 FADsys/ExamQuery 相同
   - 私有网络：`vpc-dwmmooa4`（上海SCF-Lighthouse-VPC）
   - 子网：`subnet-qd603i8t`（scf-subnet，172.16.1.0/24）
   - 访问方式：**仅内网访问**即可（本服务不访问公网）
5. 触发器/函数 URL：开启**函数 URL**（默认域名，无鉴权），拿到
   `https://1300190563-xxxxx.ap-shanghai.tencentscf.com` 填进前端页面的 `API_BASE`
   （`christmas/index.html` 顶部，搜 `API_BASE`）
6. 验证：

   ```bash
   curl https://<函数URL>/api/health        # {"ok":true}
   curl https://<函数URL>/api/photos        # {"photos":[]}
   ```

## 重要约束

- **改 MONGO_URI 为内网地址后，此函数永远依赖第 4 步的 VPC 绑定**——去掉绑定就会 503。
- 本服务不提供 DELETE：清理照片直接操作 MongoDB（`xmas.photos` 集合）。
- 上限：单张 dataURL ≤ 4MB 文本、总量 300 张、每 IP 300 次/15 分钟。
  扩容改 `src/config.js` 的 `limits` 后重新打 zip 上传。
- 函数 URL 是公网的（无 EdgeOne 那层回源鉴权），照片墙对任何拿到 URL 的人开放读写
  ——这是贺卡的预期形态，但别往里放敏感内容。

## 本地演练

```bash
# 隧道到服务器 Mongo（连接串换 127.0.0.1:27018）
ssh -N -L 27018:127.0.0.1:27017 lighthouse &
MONGO_URI="$(ssh lighthouse sudo cat /root/.xmas-mongo-uri | sed 's#@10.0.16.11:27017#@127.0.0.1:27018#')" \
  PORT=9100 node index.js
```
