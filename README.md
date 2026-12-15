# AI⁴MS — 统一研发门户

> AI for Molecular Science · 嘉庚创新实验室材料研发统一入口

深空科技风格的 Web 门户，承载智能谱学分析、高分子研发和实验自动化监控三大子平台的导航、统一认证和应用管理。

---

## 技术栈

| 层 | 技术 |
|----|------|
| 前端框架 | React 18 + TypeScript + Vite |
| UI 样式 | Tailwind CSS 3 + 自定义深空主题 |
| 动效 | Framer Motion |
| 路由 | React Router v7（鉴权守卫） |
| 状态管理 | Zustand |
| HTTP | Axios（拦截器 + Token 附加） |
| 后端 | Python FastAPI |
| 数据库 | MongoDB |
| 认证 | HMAC-SHA256 自签名 Token（SSO 兼容） |

## 项目结构

```
AI4MS/
├── frontend/                    # React SPA 前端
│   ├── src/
│   │   ├── api/client.ts        # Axios 封装 + 全部 API 函数
│   │   ├── stores/authStore.ts  # Zustand 鉴权状态
│   │   ├── hooks/useAuth.ts     # 鉴权 Hook
│   │   ├── router.tsx           # 路由 + AuthGuard/GuestGuard
│   │   ├── components/
│   │   │   ├── StarFieldBg.tsx  # Canvas 星场粒子背景
│   │   │   ├── Layout.tsx       # 全局布局（光晕 + 导航）
│   │   │   ├── UserNav.tsx      # 用户头像下拉菜单
│   │   │   └── AppCard.tsx      # 应用入口卡片
│   │   └── pages/
│   │       ├── LoginPage.tsx    # 登录
│   │       ├── RegisterPage.tsx # 邀请码注册
│   │       ├── HomePage.tsx     # 门户首页
│   │       ├── NotFoundPage.tsx # 404
│   │       └── admin/
│   │           ├── UsersPage.tsx    # 用户管理
│   │           └── InvitesPage.tsx  # 邀请码管理
│   └── ...配置文件
├── backend/                     # FastAPI 后端
│   ├── app/
│   │   ├── main.py              # 应用入口 + CORS + lifespan
│   │   ├── core/
│   │   │   ├── config.py        # Pydantic Settings 配置
│   │   │   └── auth.py          # Token 生成/校验 + 鉴权守卫
│   │   ├── models/identity.py   # User / InviteCode 领域模型
│   │   ├── infra/
│   │   │   ├── mongo.py         # MongoDB 连接管理
│   │   │   └── repositories.py  # 数据仓储层
│   │   ├── services/auth_service.py  # 注册/登录业务逻辑
│   │   └── api/v1/
│   │       ├── auth.py          # /auth/login, /auth/register, /auth/me
│   │       └── admin.py         # /admin/users, /admin/invite-codes
│   └── scripts/create_admin.py  # 管理员创建脚本
└── docs/superpowers/            # 设计文档与实施计划
```

## 页面与路由

| 路由 | 页面 | 权限 |
|------|------|------|
| `/login` | 登录页 | 公开（未登录） |
| `/register` | 注册页 | 公开（未登录） |
| `/` | 门户首页 — 三应用卡片启动器 | 需登录 |
| `/admin/users` | 用户管理 | 仅 admin |
| `/admin/invites` | 邀请码管理 | 仅 admin |
| `*` | 404 页面 | 公开 |

### 子平台入口

| 平台 | 链接 |
|------|------|
| 🔬 智能谱学分析 | https://specagent.xmuzc.com |
| 🧬 高分子研发 | https://specpoly.xmuzc.com |
| 🖥️ 实验自动化监控 | https://speclabos.xmuzc.com |

点击卡片时自动携带 Token 跳转，子平台校验通过后直接登录（SSO）。

## 反馈与版本边界

- 自 2.0.0 起，AI4MS 仅管理 `Spec_Agent`、`Poly_Agent`、`SpecLabOS`、`RAGPortal` 四个子平台的文本反馈；Plane 工作区反馈由 Plane 自身的反馈 API、数据库、FileAsset/S3 与审计闭环管理。
- 自有反馈继续保留 `open / in_progress / done / closed` 四态处置模型和处置说明历史；1.1 已存在的四态数据无需迁移。
- 4.21 曾短暂写入 AI4MS 的 `platform=plane` 反馈仅为历史源数据，不再出现在 AI4MS 管理端，也不能通过 AI4MS API 修改或删除。默认发布前必须先在 Plane 侧执行 AI4MS 历史反馈 dry-run 预检；2026-10-09 用户明确取消该凭据门禁并授权直接发布，本轮未执行生产预检，取得凭据后仍需补做并按结果导入验收。
- `/api/v1/plane-feedback`、Plane 专用 HMAC、GridFS 截图链路和相关环境变量已在 2.0.0 移除。

### 运行后端测试

```bash
cd backend
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt pytest
PYTHONPATH=. pytest -q
```

测试默认连接 `mongodb://127.0.0.1:27118` 的 `ai4ms_feedback_api_tests`；可用 `MONGODB_URI` 与 `MONGODB_DB` 覆盖，测试库会在每例前后清空。

## 快速开始

### 环境要求

- **Node.js** ≥ 18
- **Python** ≥ 3.10
- **MongoDB** ≥ 6.0（已运行）

### 1. 克隆仓库

```bash
git clone <repo-url>
cd AI4MS
```

### 2. 安装依赖

```bash
# 后端
cd backend
pip install -r requirements.txt

# 前端
cd ../frontend
npm install
```

### 3. 配置环境变量

```bash
cd ../backend
cp .env.example .env
# 编辑 .env，设置 AUTH_SECRET 和 MongoDB 连接信息
```

### 4. 创建管理员账号

```bash
python scripts/create_admin.py admin <your-password>
```

### 5. 启动

**开发模式**（前后端分离，支持热更新）：

```bash
# 终端 1：启动后端（端口 8000）
cd backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 终端 2：启动前端 dev server（端口 5173，API 代理到 8000）
cd frontend
npm run dev
```

浏览器打开 `http://localhost:5173`。

**生产部署**（单端口，FastAPI 托管前端静态文件）：

```bash
# 1. 构建前端
cd frontend
npm run build

# 2. 启动后端（同时提供 API 和前端页面）
cd ../backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

浏览器打开 `http://<IP>:8000`，一个端口搞定。

## 环境变量

后端 `.env` 配置：

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `MONGODB_URI` | MongoDB 连接地址 | `mongodb://localhost:27017` |
| `MONGODB_DB` | 数据库名 | `spec_agent` |
| `AUTH_ENABLED` | 启用鉴权 | `true` |
| `AUTH_TOKEN_EXPIRE_HOURS` | Token 有效期（小时） | `12` |
| `AUTH_SECRET` | HMAC 签名密钥 | 必填（生产环境） |
| `CORS_ORIGINS` | 允许的前端域名 | `http://localhost:5173` |

## API 端点

### Auth

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/v1/auth/login` | 用户登录 |
| POST | `/api/v1/auth/register` | 邀请码注册 |
| GET | `/api/v1/auth/me` | 获取当前用户状态 |
| POST | `/api/v1/auth/change-password` | 修改当前用户密码 |

### Admin（需 admin 角色）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/v1/admin/users` | 用户列表 |
| PATCH | `/api/v1/admin/users/{id}/status` | 启用/禁用用户 |
| PATCH | `/api/v1/admin/users/{id}/password` | 重置用户密码（不支持管理员及 Plane 自动创建的账号） |
| GET | `/api/v1/admin/invite-codes` | 邀请码列表 |
| POST | `/api/v1/admin/invite-codes` | 创建邀请码 |
| PATCH | `/api/v1/admin/invite-codes/{id}/disable` | 禁用邀请码 |

统一响应格式：`{ code: 0, message: "ok", data: {...} }`

## 设计系统

**深空科技** · 深黑底色 + 蓝紫径向光晕

- **背景**：多层径向渐变光晕 + Canvas 星场粒子动画
- **卡片**：每张卡片独立强调色（蓝/紫/绿），顶部渐变发光线，hover 发光上浮
- **登录/注册**：居中玻璃质感卡片，蓝紫渐变按钮
- **管理后台**：极简线条表格，彩色状态圆点 + 角色 Badge
- **动效**：Framer Motion stagger 入场、hover 过渡、Dialog 缩放

## 认证机制

与子平台（Spec_Agent 等）使用完全相同的 Token 算法：

- **格式**：`{base64(payload)}.{hmac_sha256_signature}`
- **密码哈希**：PBKDF2-SHA256，260,000 次迭代
- **注册方式**：邀请码制（不开放公开注册）
- **角色模型**：`admin` / `user`
- **密码管理**：用户可在右上角头像菜单中「修改密码」（需验证原密码）；管理员可在「用户管理 → 用户列表」中重置普通用户密码，管理员账号及 Plane 自动创建的临时账号不支持重置

## License

Internal — 嘉庚创新实验室
