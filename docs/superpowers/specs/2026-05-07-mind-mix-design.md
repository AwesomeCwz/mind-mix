# Mind Mix — 设计文档

## 概述

Mind Mix 是一个 AI 名人对话平台。用户通过 nuwa-skill 蒸馏出的名人 skill 生成角色，与单个角色对话，或选择多个角色进行圆桌、论坛、辩论等讨论。用户可分享会话到广场，其他用户可浏览、评论、点赞。

## 技术栈

| 层 | 技术 | 理由 |
|----|------|------|
| 前端框架 | Next.js 15 (App Router) | 全栈一体，SSR 利于广场 SEO |
| UI | React + Tailwind CSS | 组件化，utility-first |
| UI 设计 | frontend-design skill 生成 | 专业设计质量 |
| 状态管理 | Zustand | 轻量，适合聊天流 |
| 实时通信 | SSE (Server-Sent Events) | 单向推送，比 WebSocket 简单 |
| 后端 | Next.js API Routes | 同框架内，零额外进程 |
| 数据库 | SQLite + Drizzle ORM | 零独立进程，2GB 内存友好 |
| 认证 | JWT + bcrypt | 无状态，简单 |
| AI | Qwen API (通义千问) | 国内可用 |
| 反向代理 | Caddy | 自动 HTTPS，轻量 |
| 部署 | Docker Compose | 本地=生产，一键部署 |

## 服务器约束

阿里云轻量应用服务器，2核2GB RAM / 40GB 存储。

内存预算：
- 系统 ~200MB
- Node.js (Next.js SSR) ~200MB
- SQLite (嵌入式) ~10MB
- Caddy ~15MB
- 剩余 ~1.6GB（用于 API 调用突发）

**Swap（虚拟内存）**：配置 2GB swap。正常运行时不会用到，但 Docker 构建和 `npm install` 时内存可能短暂飙升到 ~1.8GB，swap 防止 OOM kill 进程。

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 架构

```
mind-mix/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/             # 登录/注册路由组
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (chat)/             # 聊天路由组
│   │   │   ├── chat/[roleId]/page.tsx      # 单人对话
│   │   │   ├── discuss/[id]/page.tsx       # 多人讨论
│   │   │   └── history/page.tsx            # 历史记录
│   │   ├── (square)/           # 广场路由组
│   │   │   ├── square/page.tsx
│   │   │   └── square/[id]/page.tsx
│   │   ├── api/                # API Routes
│   │   │   ├── chat/route.ts             # 单人对话
│   │   │   ├── discuss/route.ts          # 多人讨论
│   │   │   ├── roles/route.ts            # 角色列表
│   │   │   ├── square/route.ts           # 广场
│   │   │   ├── auth/route.ts             # 认证
│   │   │   └── sse/[sessionId]/route.ts  # SSE 推送
│   │   └── layout.tsx
│   ├── components/             # UI 组件
│   ├── lib/                    # 工具库
│   │   ├── db.ts               # Drizzle 连接
│   │   ├── qwen.ts             # Qwen API 客户端
│   │   ├── nuwa.ts             # Skill 加载
│   │   └── session.ts          # 讨论编排器
│   └── types/                  # TypeScript 类型
├── drizzle/
│   └── schema.ts               # 数据库 schema
├── skills/                     # nuwa 生成的名人 skill 文件
├── Dockerfile
├── docker-compose.yml
├── deploy.sh
└── package.json
```

## 数据库 Schema

### users
`id (pk), username (unique), email (unique), password_hash, avatar_url, created_at`

### roles
`id (pk), name, avatar_url, bio, skill_file (文件名如 feynman.md), tags (json), created_at`

### conversations
`id (pk), user_id (fk->users), title, mode (single|roundtable|forum|debate), created_at, updated_at`

### role_conversation (关联表)
`id (pk), conversation_id (fk), role_id (fk), order_index`

### messages
`id (pk), conversation_id (fk), role_id (null=用户), content, created_at, message_order`

### shares
`id (pk), conversation_id (fk), user_id (fk), title, likes_count, created_at`

### comments
`id (pk), share_id (fk), user_id (fk), content, created_at`

### likes
`id (pk), share_id (fk), user_id (fk), created_at` — 防重复点赞

## Role 与 Skill 的对应

一对一关系。数据库 `roles` 表的 `skill_file` 字段指向 `skills/` 目录下的 `.md` 文件。

```
数据库: { id: 1, name: "费曼", skill_file: "feynman.md" }
文件:   skills/feynman.md  (nuwa-skill 蒸馏生成)
```

页面展示角色信息（头像、名字、简介），对话时后端读取对应 skill 文件内容作为 system prompt 传给 Qwen API。

## 讨论编排器 (`lib/session.ts`)

### 公共机制

所有模式下，角色调用 Qwen API 时：
- system prompt = nuwa skill 内容 + 当前讨论模式指令
- 每次调用带上完整对话历史，角色能听到之前的发言并回应
- 通过 SSE 逐字推送每个角色的回复

### 模式一：圆桌论坛

顺序发言，每轮递进。

```
用户: "AI会取代人类吗？"
  → 角色A 首次发言
  → 角色B 听到用户问题 + 角色A的话，可以赞同/反驳/补充
  → 角色C 听到前两人的话，加入讨论
  → Round 2: 用户可追问或角色继续深化
```

- 按选中顺序依次调用
- system prompt 加轮次和位置信息（"你是第3个发言的，请结合前面讨论发言"）
- 支持追问：用户可在任意轮次插入新问题或点名
- 默认 2 轮

### 模式二：自由论坛

插话、@、话题漂移。

```
角色A: "我觉得AI只是工具..."
  ↓
角色B 的回复策略:
  ├── 回应角色A: "费曼说得对，但我补充一点..."
  ├── 直接回答用户问题: "我认为关键是..."
  └── 提出新角度: "大家有没有想过另一个问题..."
角色C: 可以 @角色A / @角色B / 跑题
```

决策函数控制发言顺序：
```typescript
function decideNextSpeaker(roles, history): {
  who: Role,
  targets: Role[],
  type: 'reply' | 'new_topic' | '@mention'
}
```

规则：
1. 最近被提到的角色优先发言
2. 连续发言超过2次的角色降权
3. 沉默超过2轮的角色触发回应
4. 最大轮数限制，到数自动结束

### 模式三：辩论

正反方交锋，严格阶段控制。

```
阶段1 立论: 正方A → 反方B
阶段2 驳论: 正方A(反驳) → 反方B(反驳)
阶段3 自由辩: A → B → A → B (快速交锋，每轮150字内)
阶段4 总结: 反方B → 正方A (可选主持人点评)
```

- 每个阶段有不同 prompt 指令（立论/驳论/"请逐一反驳对方观点"/总结陈词）
- 主持人角色（如果有）system prompt 不同（保持中立，点评双方）
- 用户可随时点名指定角色回应

### 防止无止境讨论

| 层级 | 机制 |
|------|------|
| 最大轮数 | 硬性上限：圆桌2轮、论坛5轮、辩论4阶段 |
| 沉默检测 | 连续2轮回复都极短(<20字)，话题枯竭自动结束 |
| 用户打断 | 用户发消息随时打断 |
| 重复检测 | 回复与历史高度重复则跳过该角色 |

### 代码结构

```typescript
interface Session {
  id: string;
  mode: 'roundtable' | 'forum' | 'debate';
  roles: Role[];
  messages: Message[];
  currentRound: number;
  maxRounds: number;
}

async function runSession(input: string, config: SessionConfig): AsyncGenerator<Event>
async function* roundTable(session, input)
async function* forum(session, input)
async function* debate(session, input)
async function callQwen(session, role, options?)
```

### SSE 推送

```
event: reply
data: {"role": "费曼", "content": "我觉得...", "stage": "立论"}

event: reply
data: {"role": "马斯克", "content": "我同意...", "stage": "立论"}

event: done
data: {"sessionId": "123"}
```

## 认证

- JWT 无状态，不占服务器内存
- 未登录：可浏览广场、浏览角色列表、查看公开分享
- 已登录：可发起对话、分享会话、评论、点赞

## 部署流程

```
本地开发:  npm run dev (热更新调试)
构建:      docker compose build (生产镜像)
推送:      git push GitHub
部署:      ssh server && git pull && docker compose up -d --build
```

### Docker Compose

```yaml
services:
  app:
    build: .
    ports: ["3000:3000"]
    env_file: .env
    volumes:
      - ./data:/app/data    # SQLite 数据持久化
      - ./skills:/app/skills
  caddy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
volumes:
  caddy_data:
```

### deploy.sh

```bash
#!/bin/bash
# 1. 本地构建 Docker 镜像
docker compose build
# 2. SSH 到服务器，拉代码，重启
ssh user@server "cd /opt/mind-mix && git pull && docker compose up -d --build"
```

## 广场

- 完整对话记录静态展示（分享后不可编辑）
- 用户可评论、点赞
- 广场页面 SSR 渲染，利于 SEO
- 未登录用户可浏览，登录用户可互动

## 后续优化（超出当前范围）

- 用户量上来后 SQLite 迁 PostgreSQL（数据迁移简单，一个文件导出）
- 对话缓存（减少重复问题的 API 调用）
- WebSocket 替代 SSE（如果未来需要双向实时交互）
