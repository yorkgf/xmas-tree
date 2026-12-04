#!/usr/bin/env bash
# 构建圣诞卡照片墙 API 的 SCF Web 函数部署包
#
# 产物： xmas-card-api-scf-YYYYMMDD.zip
# 这是 **Web 函数** 包（scf_bootstrap 启动，listen 9000），上传到 SCF 控制台。
#
# 用法： ./build-zip.sh
set -euo pipefail

cd "$(dirname "$0")"
SRC_DIR="$(pwd)"
STAMP="$(date +%Y%m%d)"
ZIP_NAME="xmas-card-api-scf-${STAMP}.zip"
STAGE="$(mktemp -d "${TMPDIR:-/tmp}/scf-xmas-XXXXXX")"
trap 'rm -rf "$STAGE"' EXIT

echo "==> 暂存目录 $STAGE"
cp index.js scf_bootstrap package.json "$STAGE/"
cp -r src "$STAGE/src"

echo "==> 安装生产依赖"
( cd "$STAGE" && npm install --omit=dev --no-audit --no-fund --silent )

echo "==> 打包 $ZIP_NAME"
( cd "$STAGE" && zip -qr "$SRC_DIR/$ZIP_NAME" . )

echo "==> 自检"
unzip -l "$SRC_DIR/$ZIP_NAME" | grep -E 'scf_bootstrap|index.js|node_modules/mongodb' >/dev/null && echo "结构 OK"

echo "完成：$SRC_DIR/$ZIP_NAME（$(du -h "$SRC_DIR/$ZIP_NAME" | cut -f1)）"
