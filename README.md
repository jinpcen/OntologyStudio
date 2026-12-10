# OntologyStudio — 本体适配器

本仓库以 **NVIDIA Auto Ontology** 上游主干为基线，落地为可自行维护、可编译、可启动的本体平台工程。

- 上游仓库：[`NVIDIA/auto-ontology`](https://github.com/NVIDIA/auto-ontology)
- 基线 commit：`d1bc33e456f7fbfee792e6e7d2d7c681fc8a6755`（2026-12-04）
- 上游版本：`1.4.0`（`pyproject.toml` / `frontend/package.json`）
- 许可：Apache-2.0（见 `LICENSE`、`OPEN_SOURCE_NOTICE`、`THIRD_PARTY_NOTICES.md`、`CONTAINER_THIRD_PARTY_NOTICES.md`）
- 上游原始 README 保留为 [`UPSTREAM_README.md`](./UPSTREAM_README.md)

本项目面向后续「本体适配器」改造，当前阶段只负责把上游主干完整落地并跑通：依赖安装 → 编译 → 数据库迁移 → 启动 → 健康校验。

---

## 架构与端口

默认运行形态为 **Docker Compose 全栈**：

| 服务 | 端口 | 说明 |
|---|---|---|
| `auto-ontology-frontend` | `3000` | Next.js 前端 / Web 应用 |
| `auto-ontology` | `3001` | FastAPI 后端；存活探针 `/api/health/live` |
| `ingestion-service` | `3002` | 本体摄取服务；存活探针 `/health/live` |
| `pgadmin` | `5050` | pgAdmin 管理界面 |
| `postgres` | `5432` | Postgres 17 + pgvector，卷 `postgres_data` |

一次性 Job（不常驻）：`auto-ontology-migrate`（Alembic，拥有 `public`/本体 schema）、`frontend-migrate`（Prisma，拥有 `frontend` schema）。

## 环境要求

- Docker Engine 24+，并安装 **Compose v2** 插件（`docker compose version` 可用；`make` 目标依赖 `--wait`，建议 Compose ≥ 2.17）。
- 推荐 8 GB+ 内存；首次构建需要拉取 `pgvector/pgvector:pg17` 与 `nvcr.io/nvidia/base/ubuntu` 基础镜像并下载 Python / Node 依赖。
- 可选（仅本地进程开发时需要，非默认路径）：`uv`、Python 3.12、Node.js 22、pnpm 10。
- 外部依赖：一个 NVIDIA API key（形如 `nvapi-...`，在 <https://build.nvidia.com> 获取）。**仅健康校验不需要 key；模型驱动的摄取、语义编译与问答需要 key。**

## 一键初始化（依赖安装 + 编译 + 迁移）

```bash
make bootstrap
```

该目标会：

1. 由 `.env.example` 生成 `.env`（已存在则保持不变），并把示例 `AUTH_SECRET` 替换为随机值；
2. 通过 `docker compose build` 安装依赖并编译镜像——后端在镜像内执行 `uv sync`，前端执行 `pnpm install` + `next build`；
3. 启动 Postgres 并等待其健康；
4. 以一次性容器执行 Alembic 与 Prisma 迁移。

> 若希望使用真实模型能力，先编辑 `.env`，至少替换 `DEFAULT_MODELS_API_KEY`（及按需的各模型角色 key）、`POSTGRES_PASSWORD`、`PGADMIN_PASSWORD`、`AUTO_ONTOLOGY_ADMIN_PASSWORD`。`AUTH_SECRET` 已自动随机化。

## 一键启动

```bash
make up
```

`make up` 会构建并后台启动全栈；Compose 的依赖顺序保证 Postgres 健康、迁移 Job 成功后再启动后端与前端。启动后打开 <http://localhost:3000>。

## 健康校验（一次性探测，不常驻）

```bash
make health
```

脚本会以有界重试探测以下端点，全部通过才返回 0：

- 后端：`http://localhost:3001/api/health/live`
- 摄取服务：`http://localhost:3002/health/live`
- 前端：`http://localhost:3000/`（HTTP 状态 < 500）

可用环境变量覆盖：`BACKEND_URL`、`INGESTION_URL`、`FRONTEND_URL`、`HEALTH_RETRIES`（默认 30）、`HEALTH_INTERVAL`（默认 5 秒）。

## 常用命令

```bash
make help        # 查看全部目标
make bootstrap   # 初始化：.env + 编译 + 迁移
make up          # 后台启动全栈
make health      # 健康探针
make ps          # 容器状态
make logs        # 跟随日志
make down        # 停止并移除容器
make restart     # down + up
make migrate     # 在容器内应用后端 + 前端迁移
```

## 目录结构

```
.
├── auto_ontology/          # FastAPI 后端、MCP、摄取与语义层
├── frontend/               # Next.js 前端（Prisma / Better Auth）
├── alembic/                # 后端数据库迁移
├── mcp/                    # MCP 服务端代码
├── helm/                   # 上游 Helm chart（保留）
├── dev_tools/              # 上游开发工具（保留）
├── docs/                   # 上游文档（保留）
├── scripts/
│   ├── prepare-env.sh      # 生成/补全 .env
│   └── health.sh           # 一次性健康探针
├── docker-compose.yml      # 默认运行编排
├── Dockerfile              # 后端镜像
├── frontend/Dockerfile     # 前端镜像
├── Makefile                # 构建 / 初始化 / 启动 / 迁移 / 健康目标
└── UPSTREAM_README.md      # 上游原始 README
```

## 常见问题（FAQ）

**1. `docker: command not found` 或 `docker compose` 不可用**
安装 Docker Engine 与 Compose v2 插件；确认 `docker compose version` 有输出。`make bootstrap` / `make up` 会先做前置检查并给出提示。

**2. 端口被占用（3000 / 3001 / 3002 / 5050 / 5432）**
在 `.env` 中修改 `POSTGRES_PORT`，或调整 `docker-compose.yml` 的宿主端口映射后重启。`make health` 的 URL 也可用环境变量覆盖。

**3. 后端启动即报 `UndefinedTable` / 连接被拒**
迁移 Job 尚未完成或 Postgres 未健康。执行 `make logs` 查看 `auto-ontology-migrate` 与 `postgres`；再执行 `make migrate`。Compose 已在后端启动前等待迁移 `service_completed_successfully`。

**4. 健康接口通过，但问答/摄取无结果**
多为未配置 NVIDIA API key。`make health` 只验证进程与页面可达，不验证模型调用。检查 `.env` 中 `DEFAULT_MODELS_API_KEY` 等是否仍为 `nvapi-your-api-key-here`。

**5. 前端构建内存不足或 Next.js 构建失败**
为 Docker 增加可用内存（建议 ≥ 8 GB）后重试 `make bootstrap`；必要时清理旧镜像与构建缓存。

**6. 需要清空数据库重新初始化**
`make down` 后删除卷：`docker compose down -v`，再 `make bootstrap`。

**7. 想用宿主进程而非容器开发**
上游提供 `uv sync`（后端）与 `pnpm install`（前端）。本仓库默认以容器为权威运行形态；宿主路径可参考 `UPSTREAM_README.md` 与 `DEPLOYMENT.md`。

## 升级上游基线

上游升级应作为独立 Issue 处理：重新 pin 一个 commit，更新本 README 的基线 commit / 版本，保留许可与第三方声明，并重跑 `make bootstrap`、`make up`、`make health`。不要直接跟随 `main` 漂移。

## 许可

本项目保留上游 Apache-2.0 许可与全部第三方声明：`LICENSE`、`OPEN_SOURCE_NOTICE`、`OPEN_SOURCE_NOTICE.license`、`THIRD_PARTY_NOTICES.md`、`CONTAINER_THIRD_PARTY_NOTICES.md`。重新分发时请一并保留。