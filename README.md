# 圣诞贺卡 · A Little Christmas Universe

粒子圣诞树 + 手势互动 + 共享照片墙。前端部署在 EdgeOne Pages，后端是 SCF 云函数，照片存在轻量服务器的 MongoDB。

---

## 使用说明（可直接转发给学生/老师）

**打开方式**：GHA Hub 主页 → Campus Tools → 🎄 Christmas Card
或直接访问：https://syllabus.fenggao-digital-garden.online/christmas/

**玩法**
1. 打开页面，点 **Enter** 推门进入圣诞小宇宙
2. **鼠标拖动**：360° 旋转圣诞树
3. 点右上角 **开启手势控制**，允许摄像头后（只在本机识别，画面不上传）：
   - **张开五指**：粒子散开
   - **拇指与食指捏合**：展开照片（捏合时手在画面中的左右位置决定选哪张）
   - **握拳**：恢复圣诞树
4. 点 **添加照片** 上传你的照片——会存进云端照片墙，**所有人打开页面都能看到**；照片平时以相框形态环绕在圣诞树旁，刷新页面后依然在
5. 不开摄像头也能看照片：点右上角 **N photos** 按钮展开/收起照片墙
6. **重聚圣诞树**：一键回到树形

**注意**
- 照片墙是公开分享的：任何拿到链接的人都能看到（也能上传），请别传敏感内容
- 不想开摄像头也完整可玩——拖动 + 点按钮即可
- 电脑、手机浏览器都支持；手机上手势用前置摄像头

---

## 管理员备注

**架构一览**

| 部件 | 位置 | 说明 |
|---|---|---|
| 前端页面 | `my-static-site` 仓库 `christmas/` | EdgeOne Pages 推送自动部署 |
| 后端 API | 本仓库 `api/`（SCF Web 函数 `xmas-card-api`） | 函数 URL：`https://1300190563-io2rda4hoa.ap-shanghai.tencentscf.com` |
| 数据 | 轻量服务器 MongoDB `xmas.photos` | 账号 `xmas`（仅授权 xmas 库），连接串在服务器 `/root/.xmas-mongo-uri` |

**日常操作**
- 清理照片：直接删 `xmas.photos` 里的文档（API 刻意不提供删除接口）
- 上限：300 张 / 单张 4MB / 读每 IP 5000 次、上传每 IP 40 次每 15 分钟。扩容：改 `api/src/config.js` 的 `limits`，重跑 `api/build-zip.sh`，控制台重新上传 zip
- 接口拆分：`GET /api/photos` 仅返回元数据列表（避开 SCF 6MB 单次响应上限），`GET /api/photos/:id` 返回单张强缓存二进制图片，`POST /api/photos` 上传照片
- 后端部署步骤：见 `api/DEPLOY.md`
- `MONGO_URI` 只配在 SCF 控制台环境变量（内网 `10.0.16.11`），永远不进 git

**故障速查**
- 页面报 `Failed to load module script ... MIME text/html`：缓存吐了旧响应；给对应资源 URL 换个 `?v=` 版本号（参考 `christmas/index.html` 现有写法），推送后自愈。注意 EdgeOne 不认 `.mjs` 的 MIME，模块文件一律用 `.js` 扩展名
- SCF 函数 443：进程启动即崩（多为连不上 Mongo）；503 `数据库暂时无法连接`：懒连接失败。两者都先查 `MONGO_URI` 内容、函数的 VPC 绑定、云联网路由、防火墙白名单 vs 函数固定出口 IP
- 照片上传没反应：看浏览器控制台 CORS/网络报错；先 curl 函数 URL 的 `/api/health` 确认后端活着
