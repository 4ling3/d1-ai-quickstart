# D1 · 注册 Key → 跑通官方示例 → 逐行能讲

> 依据：你贴出的 D1 要求 + DeepSeek / OpenAI 官方文档（2026-12-04 核对）。
> 验收标准：**能出回答、能解释每行代码、示例可运行**。
>
> **第一次接触？先读 [`小白一步步.md`](./小白一步步.md)**，它把「点哪里、敲什么、看到什么」都写好了。本文是速查版。

---

## 0. 先看懂全局：一次请求发生了什么

前端（或脚本）→ 带 Key 请求模型接口 → 模型返回结果 → 取 `choices[0].message.content`。
前端直接调模型会把 Key 暴露在浏览器里，所以真实项目要走一层后端代理（例 4）。

---

## 1. 准备环境（约 5 分钟）

1. 确认 Node ≥ 20.6（本例用 `--env-file`，本机已是 v22.23.4，可跳过）：
   ```bash
   node -v
   ```
2. 注册并充值/领取额度，拿到只显示一次的 Key：
   - DeepSeek：<https://platform.deepseek.com/api_keys>
   - OpenAI：<https://platform.openai.com/api-keys>
3. 在本目录把 `.env.example` 复制成 `.env`，填入 Key：
   ```bash
   cp .env.example .env
   ```
   然后编辑 `.env`，把 `DEEPSEEK_API_KEY=...` 换成真实值。
   - 已加入 `.gitignore`，不会被提交。
   - 不想用 `.env` 也可以直接在终端设：
     - Git Bash：`export DEEPSEEK_API_KEY="sk-xxx"`
     - PowerShell：`$env:DEEPSEEK_API_KEY="sk-xxx"`

> 纪律：Key 等同于银行卡密码。不要贴进聊天窗口、不要写进 Vue 组件、不要提交到 Git。

---

## 2. 三步跑通（先跑例 1，别一上来装 SDK）

**第 1 步：零依赖跑通（无需 npm install）**

```bash
cd D1-AI快速上手
node --env-file=.env 01-deepseek-fetch.mjs
```

预期输出：`[回答]` 一段中文解释 + `[用量]` 一段 JSON。看到回答，D1 的核心目标就达成了一半。

**第 2 步：照官方文档用 SDK 再跑一遍**

```bash
npm install openai
node --env-file=.env 02-openai-sdk-deepseek.mjs
```

这是 DeepSeek 官方文档的写法：只把 `baseURL` 改成 `https://api.deepseek.com`，其余和 OpenAI SDK 一致。

**第 3 步：跑 OpenAI 官方 quickstart 原文**

```bash
node --env-file=.env 03-openai-official.mjs
```

注意官方文档现在用 Responses API（`client.responses.create` + `input` + `output_text`），模型名会更新，以 <https://platform.openai.com/docs/quickstart> 当前页面为准。没有 OpenAI Key 可先跳过。

**加餐：前端页面怎么接**

```bash
node --env-file=.env 04-proxy-server.mjs
# 浏览器打开 http://localhost:3000
```

输入框提问 → 本地代理 `/api/chat` → DeepSeek → 回答。打开浏览器开发者工具看 Network，请求体里**只有 question，没有 Key**，这就是要能讲清楚的设计点。

---

## 3. 例 1 逐行讲解对照表（背这张表就够复述）

| 代码 | 为什么这么写 |
| --- | --- |
| `process.env.DEEPSEEK_API_KEY` | 密钥放环境变量，避免硬编码泄漏 |
| `if (!apiKey) { ... process.exit(1) }` | 前置校验，失败要给人看得懂的提示，而不是 401 天书 |
| `https://api.deepseek.com/chat/completions` | DeepSeek 兼容 OpenAI 的 chat completions 路径，但域名是自己的 |
| `messages` 数组 + `role` | 模型无状态，上下文靠数组传递；system 定人设，user 是本轮输入 |
| `model: 'deepseek-flash'` | 当前官方推荐名，旧名 `deepseek-v4-flash` 已下线但仍兼容 |
| `thinking / reasoning_effort` | 开启思考过程与思考强度；回答质量与耗时/成本权衡 |
| `stream: false` | D1 只要一次性拿到完整回答；流式（打字机效果）留给 D2 |
| `headers: Content-Type + Authorization: Bearer` | 声明 JSON 格式 + 用 Bearer 方案携带凭据 |
| `JSON.stringify(body)` | fetch 的 body 必须是字符串（或 FormData 等），对象要序列化 |
| `if (!response.ok)` | HTTP 层错误（401 鉴权 / 402 余额 / 404 路径）必须先拦下来 |
| `response.json()` | 把响应体解析成 JS 对象，才能按结构取字段 |
| `choices[0].message` | 一次请求可返回多个候选，通常取第 0 个 |
| `reasoning_content` vs `content` | 前者是思考过程，后者才是给用户看的最终答案 |
| `usage` | token 用量，用来建立成本意识，也是后续优化的依据 |

---

## 4. 常见报错速查

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `缺少 DEEPSEEK_API_KEY` | `.env` 没建或没用 `--env-file` 启动 | 复制 `.env.example` 为 `.env`，填 Key 后重跑 |
| HTTP 401 / `Authentication Fails` | Key 错、复制时带空格、用了 OpenAI 的 Key | 回控制台重新复制，确认是 DeepSeek 的 Key |
| HTTP 402 / `Insufficient Balance` | 余额不足（说明 Key 和请求都正确） | 去 <https://platform.deepseek.com/top_up> 充值；用 `node --env-file=.env 05-check-balance.mjs` 确认到账 |
| HTTP 404 | 路径或域名写错 | 必须是 `https://api.deepseek.com/chat/completions` |
| `model not found` | 模型名过时 | 用 `deepseek-flash` 或查官方文档最新名 |
| 卡住不动 / 超时 | 网络到境外/服务不通 | 检查代理；OpenAI 需能访问 `api.openai.com` |
| 前端页报 `Unexpected token '<'` | 请求打到了 HTML 而非 JSON | 确认走的是 `/api/chat`，且代理服务已启动 |
| SDK 报 `Cannot find package 'openai'` | 没装依赖 | 在本目录执行 `npm install openai` |

---

## 5. D1 验收清单

- [ ] 能说出 Key 该去哪申请、为什么不能放前端
- [ ] `01` 能跑出 `[回答]` 和 `[用量]`
- [ ] 能解释 `messages` / `role` / `model` / `stream` / `Bearer` 各自作用
- [ ] 能说清 `response.ok` 与 `response.json()` 为什么都要有
- [ ] 能区分 `reasoning_content` 和 `content`
- [ ] 能画出「前端 → 代理 → 模型 → 返回」的数据流

**30 秒复述话术（可直接用于面试/汇报）**
> 我先申请 DeepSeek 的 API Key，放在环境变量里，不进代码库。然后按官方文档用 OpenAI 兼容格式调用 `chat/completions`：请求体里带模型名、messages 上下文数组、thinking 开关和 stream 参数，header 用 Bearer 带 Key。拿到响应后先判断 HTTP 状态，再解析 JSON，从 `choices[0].message.content` 取最终答案，`usage` 看 token 成本。前端不能直接存 Key，所以我加了一层 Node 代理：浏览器只把问题发给 `/api/chat`，服务端带 Key 请求模型，再把答案返回给页面。

---

## 6. 下一步（D2 预告）

把 `stream` 改成 `true`，用 SSE / ReadableStream 做打字机效果；再加多轮对话（每轮把历史 messages 重新带上）。这两块都建立在 D1 的请求结构之上。
