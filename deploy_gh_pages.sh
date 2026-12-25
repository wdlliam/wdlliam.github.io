#!/usr/bin/env bash
# ============================================================================
# GitHub Pages 一键部署脚本（西游问道 menghuan-rpg）
#
# 用法：
#   ./deploy_gh_pages.sh <仓库地址> [分支名]
# 示例：
#   ./deploy_gh_pages.sh git@github.com:wdlliam/wdlliam.github.io.git main
#   ./deploy_gh_pages.sh https://github.com/yourname/menghuan-rpg.git gh-pages
#
# 说明：
#   - 只需要本机有 git；脚本会把 index.html / style.css / README.md / js/ 推送到
#     目标仓库指定分支（默认 main），不会改动你的本地项目结构。
#   - 用户名站点仓库（username.github.io）请用 main 分支，Pages 源设为 main/root。
#   - 首次使用前请先在 GitHub 上新建一个空仓库（不要勾选 README）。
#   - 如果设置了 GITHUB_TOKEN 环境变量，脚本会顺带调用 GitHub API 开启 Pages。
# ============================================================================
set -euo pipefail

# ---------- 参数与基本检查 ----------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"  # 游戏目录（本脚本所在目录）
REPO_URL="${1:-}"                                           # 第 1 个参数：仓库地址
BRANCH="${2:-main}"                                         # 第 2 个参数：部署分支，默认 main（用户名站点仓库用 main）

if [ -z "$REPO_URL" ]; then                                 # 没传仓库地址则打印用法
  echo "用法: $0 <仓库地址> [分支名，默认 main]"
  echo "示例: $0 git@github.com:yourname/menghuan-rpg.git"
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then                   # 检查 git 是否安装
  echo "错误：未找到 git，请先安装 git。"
  exit 1
fi

if [ ! -f "$SCRIPT_DIR/index.html" ]; then                  # 确认在正确的目录
  echo "错误：$SCRIPT_DIR 下没有 index.html，请在 menghuan-rpg 目录运行。"
  exit 1
fi

# ---------- 解析 owner/repo（用于打印链接与 API 调用） ----------
OWNER=""                                                    # GitHub 用户名/组织
REPO=""                                                     # 仓库名
case "$REPO_URL" in
  git@github.com:*)
    OWNER_REPO="${REPO_URL#git@github.com:}"                # 去掉前缀
    OWNER_REPO="${OWNER_REPO%.git}"                         # 去掉 .git
    OWNER="${OWNER_REPO%%/*}"                               # 取 owner
    REPO="${OWNER_REPO##*/}"                                # 取 repo
    ;;
  https://github.com/*)
    OWNER_REPO="${REPO_URL#https://github.com/}"            # 去掉前缀
    OWNER_REPO="${OWNER_REPO%.git}"                         # 去掉 .git
    OWNER="${OWNER_REPO%%/*}"                               # 取 owner
    REPO="${OWNER_REPO##*/}"                                # 取 repo
    ;;
esac

# ---------- 准备临时部署仓库 ----------
TMP="$(mktemp -d)"                                          # 创建临时目录
trap 'rm -rf "$TMP"' EXIT                                   # 退出时自动清理临时目录

cd "$TMP"                                                   # 进入临时目录
git init -q                                                 # 初始化空仓库
git checkout -q -b "$BRANCH"                                # 切到目标分支

cp "$SCRIPT_DIR/index.html" "$SCRIPT_DIR/style.css" .       # 复制入口页面与样式
cp -r "$SCRIPT_DIR/js" .                                    # 复制全部脚本目录
if [ -f "$SCRIPT_DIR/README.md" ]; then cp "$SCRIPT_DIR/README.md" .; fi  # 有 README 一并部署
touch .nojekyll                                             # 关闭 GitHub Jekyll 处理，避免下划线文件被忽略

# 若本机未配置 git 身份，则给本次提交用临时身份（不改全局配置）
if [ -z "$(git config user.name || true)" ]; then           # 未设置用户名
  git config user.name "menghuan-rpg deploy"                # 临时用户名
fi
if [ -z "$(git config user.email || true)" ]; then          # 未设置邮箱
  git config user.email "deploy@users.noreply.github.com"   # 临时邮箱
fi

git add -A                                                  # 暂存全部文件
git commit -q -m "Deploy 西游问道 to GitHub Pages ($(date '+%Y-%m-%d %H:%M'))"  # 提交

# ---------- 推送到远程 ----------
echo ">>> 正在推送到 $REPO_URL 的 $BRANCH 分支 ..."
git push -f "$REPO_URL" "HEAD:$BRANCH"                      # 强制推送（部署分支以仓库内容为准，覆盖历史）

# ---------- 可选：自动开启 Pages（需要 GITHUB_TOKEN） ----------
if [ -n "${GITHUB_TOKEN:-}" ] && [ -n "$OWNER" ] && [ -n "$REPO" ]; then  # 有 token 且能解析出 owner/repo
  echo ">>> 检测到 GITHUB_TOKEN，尝试开启 GitHub Pages ..."
  # 查询当前 Pages 配置（存在则返回 200，否则 404）
  CODE="$(curl -s -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer $GITHUB_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    "https://api.github.com/repos/$OWNER/$REPO/pages" || true)"
  if [ "$CODE" = "200" ]; then                              # Pages 已开启，更新源分支
    curl -s -X PUT \
      -H "Authorization: Bearer $GITHUB_TOKEN" \
      -H "Accept: application/vnd.github+json" \
      -d "{\"source\":{\"branch\":\"$BRANCH\",\"path\":\"/\"}}" \
      "https://api.github.com/repos/$OWNER/$REPO/pages" >/dev/null || true
  else                                                      # Pages 未开启，创建
    curl -s -X POST \
      -H "Authorization: Bearer $GITHUB_TOKEN" \
      -H "Accept: application/vnd.github+json" \
      -d "{\"source\":{\"branch\":\"$BRANCH\",\"path\":\"/\"}}" \
      "https://api.github.com/repos/$OWNER/$REPO/pages" >/dev/null || true
  fi
  echo ">>> 已尝试开启 Pages。"
fi

# ---------- 输出结果 ----------
echo ""
echo "✅ 部署完成！"
if [ -n "$OWNER" ] && [ -n "$REPO" ]; then                  # 能解析出 GitHub 仓库地址
  echo "仓库: https://github.com/$OWNER/$REPO"
  echo "访问地址: https://$OWNER.github.io/$REPO/  （首次生效约 1~2 分钟）"
  echo "如果访问 404，请到仓库 Settings → Pages，确认 Source 选择 Branch: $BRANCH / (root)。"
else
  echo "已推送到 $REPO_URL 的 $BRANCH 分支。"
fi
echo "提示：之后改代码只需再次运行本脚本即可更新。"
