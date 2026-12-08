# Prompt 三版实验记录（由 10-prompt-compare.mjs 自动生成）

- 日期：2026/12/8 15:29:48
- 模式：noexample（每版 3 次）
- 固定输入：解释一下前端开发里的代理（dev proxy）是干什么的，为什么它能保护 API Key。
- 固定参数：{"model":"deepseek-flash","temperature":1,"max_tokens":2000}
- 唯一变量：system prompt（v1 裸指令 → v2 角色+格式+示例 → v3 再加约束+拒答）

## 一、自动统计（可复核的客观项）

| 版本 | 第几次 | 字数 | 开篇结论 | 要点数 | 分点数 | 小标题数 | 提到 Key | 提到代理/同源 | 耗时ms | 输入token | 输出token | 思考token |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| v1 | 1 | 1548 | 是 | 0 | 4 | 3 | 是 | 是 | 9776 | 54 | 1439 | 805 |
| v1 | 2 | 1128 | 否 | 0 | 3 | 2 | 是 | 是 | 12319 | 54 | 2000 | 1564 |
| v1 | 3 | 1798 | 否 | 0 | 18 | 4 | 是 | 是 | 8119 | 54 | 1203 | 465 |
| v2 | 1 | 1571 | 是 | 3 | 0 | 0 | 是 | 是 | 5699 | 192 | 964 | 343 |
| v2 | 2 | 1220 | 是 | 3 | 0 | 0 | 是 | 是 | 10828 | 192 | 1862 | 1369 |
| v2 | 3 | 1723 | 是 | 3 | 0 | 0 | 是 | 是 | 6700 | 192 | 1203 | 553 |
| v3 | 1 | 554 | 否 | 3 | 0 | 0 | 是 | 是 | 6230 | 162 | 1175 | 929 |
| v3 | 2 | 455 | 是 | 3 | 0 | 0 | 是 | 是 | 4599 | 162 | 756 | 513 |
| v3 | 3 | 674 | 是 | 3 | 0 | 0 | 是 | 是 | 4569 | 162 | 761 | 427 |

> **空正文排查口诀**：字数=0 且输出 token 打满 → 思考吃光预算，调大 `max_tokens`，别改 prompt。

## 二、三版回答原文（手动填最后一列）

> 把「结构稳定性」「是否跑题」的判断写在每段回答下面，别只贴结果。

### v1 · 第 1 次

**一句话：dev proxy 是开发服务器提供的一层“本地反向代理”**，浏览器把请求发给本地 dev server，再由 dev server 转发到真正的后端/第三方 API。它常用来解决跨域、路径重写、mock、统一入口等。

### 它一般怎么工作

比如前端请求：

```text
GET /api/users
```

Vite/webpack-dev-server 配置了代理后，会转发为：

```text
GET https://api.example.com/users
```

浏览器只看到同源的 `/api/users`，跨域和 CORS 问题由 dev server 处理。

Vite 示例：

```js
server: {
  proxy: {
    '/api': {
      target: 'https://api.example.com',
      changeOrigin: true,
      rewrite: p => p.replace(/^\/api/, ''),
      headers: {
        Authorization: `Bearer ${process.env.API_KEY}`
      }
    }
  }
}
```

浏览器请求 `/api/users`，dev server 在服务端加上 `Authorization` 头再转发给上游 API。

### 为什么它能“保护” API Key

关键在于：**API Key 只存在于 dev server 的 Node.js 进程环境里，不进入浏览器代码、不进入前端打包产物、不出现在浏览器 Network 面板里。**

浏览器看到的是：

```text
浏览器 -> /api/users -> 本地 dev server
```

而 dev server 到上游 API 才带 Key：

```text
本地 dev server -> https://api.example.com/users
  Header: Authorization: Bearer xxx
```

所以浏览器端无法直接拿到这个 Key。它保护的本质不是加密，而是把密钥从“客户端运行环境”移到了“服务端代理进程”。

### 但要注意边界

1. **dev proxy 只适合开发环境**  
   生产构建后没有 Vite/webpack dev server，proxy 不生效。生产要用后端 BFF、Serverless、API Gateway 或 Nginx 反向代理。

2. **Key 不能写进前端可见的变量**  
   例如 Vite 里 `VITE_API_KEY` 会被打包进客户端代码，这就暴露了。只有 dev server 配置里通过 `process.env` 读取的变量才不在浏览器 bundle 中。

3. **代理不是绝对安全**  
   能访问开发机、仓库、`.env`、CI 环境变量的人仍可能拿到 Key。Key 应放在服务端环境变量/密钥管理系统中，不要提交到 Git。

4. **纯前端应用不能真正安全地内置长期 API Key**  
   只要 Key 下发到浏览器，就能被用户找到。所谓“用代理保护 Key”，前提是代理运行在服务端，由服务端持有 Key 并代为请求。

总结：**dev proxy 通过让浏览器只访问本地同源代理、由代理在服务端注入 API Key，从而避免 Key 出现在前端代码和网络请求中；但它是开发期方案，生产环境必须用真正的后端代理或 BFF。**

> 我的判断：结构稳定性＝差（分点 4/3/18、小标题 3/2/4 全在变）；是否跑题＝否，但答得散；首字质量＝中（定义式开头）

### v1 · 第 2 次

**dev proxy（开发代理）**是前端开发服务器（如 Vite、webpack-dev-server、Next.js 等）提供的一个转发功能：浏览器请求本地开发服务器上的某个路径，开发服务器再把这个请求转发到真正的后端或第三方 API。

它常见用途：

1. **解决跨域 CORS**：浏览器只请求 `http://localhost:5173/api/...`，同源；由开发服务器转发到 `https://api.example.com`，服务器之间不受浏览器 CORS 限制。
2. **统一 API 路径**：前端统一写 `/api/xxx`，开发时代理到本地后端，生产时由网关/Nginx 转发。
3. **在开发服务器侧注入鉴权信息**：比如给转发请求加 API Key、Token、Header。

---

### 它为什么能保护 API Key？

关键点是：**API Key 不进入浏览器，而是留在开发服务器/后端进程里。**

不用代理时，前端代码可能这样写：

```js
fetch('https://api.example.com/data', {
  headers: { Authorization: `Bearer ${API_KEY}` }
})
```

这个 `API_KEY` 会被打包进 JS，用户打开 DevTools、看源码、抓包都能拿到。前端代码没有秘密。

用 dev proxy 后：

```js
fetch('/api/data')
```

开发服务器配置代理：

```js
// 以 Vite 为例，示意
server: {
  proxy: {
    '/api': {
      target: 'https://api.example.com',
      changeOrigin: true,
      rewrite: path => path.replace(/^\/api/, ''),
      headers: {
        Authorization: `Bearer ${process.env.API_KEY}`
      }
    }
  }
}
```

请求链路变成：

```text
浏览器 -> localhost 开发服务器 /api/data -> 第三方 API
          （在这里加 API Key）
```

浏览器只能看到对 `localhost/api/data` 的请求，**看不到代理服务器发往第三方 API 时附加的 Key**；Key 也不在前端 bundle 里。

---

### 重要

> 我的判断：结构稳定性＝差（分点 3、小标题 2，篇幅短但仍是散文）；是否跑题＝否；首字质量＝中

### v1 · 第 3 次

前端开发里的 **dev proxy（开发代理）**，通常指 Vite / Webpack Dev Server / Create React App 等开发服务器提供的一层转发：浏览器请求发到本地开发服务器，例如 `/api/...`，开发服务器再把它转发到真实后端或第三方 API。它不是浏览器里的代理，而是 **Node 开发服务器进程里的中间件**。

### 它主要干什么

1. **解决跨域 CORS**  
   浏览器只请求同源的 `http://localhost:5173/api`，由 dev server 去请求真正的 `https://api.example.com`，跨域发生在服务端之间，不受浏览器 CORS 限制。

2. **路径重写**  
   比如把 `/api/users` 转发成 `https://api.example.com/v1/users`。

3. **在开发环境注入密钥/请求头**  
   让浏览器只请求本地代理，代理在转发时从环境变量读取 API Key，并加到发往上游的请求头里。

4. **统一开发环境配置**  
   本地可以模拟后端、改 target、处理 cookie、日志等。

### 为什么它能保护 API Key

关键在于：**API Key 不进入浏览器运行环境**。

以 Vite 为例，概念上是这样：

```ts
// vite.config.ts 简化示意
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'https://api.example.com',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api/, ''),
        headers: {
          Authorization: `Bearer ${process.env.API_KEY}`,
        },
      },
    },
  },
})
```

浏览器里前端代码只写：

```ts
fetch('/api/users')
```

实际过程是：

```text
浏览器 -> localhost dev server: /api/users
dev server -> api.example.com: /users，并带上 API_KEY
```

这样：

- 前端 JS bundle 里没有 Key；
- 浏览器 Network 面板里看到的请求头没有 Key；
- 用户查看页面源码、打包产物也看不到 Key；
- Key 只存在于开发服务器进程的环境变量里。

### 但必须强调边界

**dev proxy 只适合本地开发，不是生产环境的密钥保护方案。**

生产构建后没有 Vite/Webpack dev server，不能依赖它隐藏 Key。生产环境需要：

- 后端代理 / BFF；
- Serverless Function / Edge Function；
- API Gateway；
- 自己的服务端接口。

也就是：

```text
浏览器 -> 你的后端/BFF（带用户鉴权） -> 第三方 API（带 secret key）
```

如果直接把 secret key 写进前端代码、`VITE_` 前缀环境变量、打包产物或浏览器请求里，它一定会暴露。注意 Vite 中只有 `VITE_` 前缀变量会暴露给客户端，所以 secret 不要用这个前缀。

### 还要注意

代理能隐藏 Key，但代理接口本身不能无脑开放。生产代理应加：

- 用户登录/鉴权；
- 限流；
- 请求参数校验；
- 目标域名和路径白名单；
- 最小权限的 API Key；
- 密钥轮换和日志脱敏。

总结：**dev proxy 是开发期把浏览器请求转发到上游、并在服务端侧注入密钥的手段；它保护 API Key 的原因是 Key 不进入浏览器，只存在于开发服务器进程。但它只解决开发环境问题，生产必须用真正的服务端代理。**

> 我的判断：结构稳定性＝差（分点 18、小标题 4，最啰嗦）；是否跑题＝否；首字质量＝中

### v2 · 第 1 次

结论——dev proxy 是 Vite 开发服务器充当的“同源转发中间人”：浏览器只请求 `/api/xxx`，真正的跨域请求和密钥由 Node 侧的 dev server 发出，因此密钥不会出现在浏览器里。

要点一：它的本职是解决跨域和路径拼接。开发时前端跑在 `localhost:5173`，后端在 `localhost:8080`，浏览器直连会触发 CORS；配好 proxy 后，浏览器以为在请求同源地址，dev server 再替你转发到真实后端，顺便改写路径、加 `changeOrigin`。

要点二：密钥之所以“看不到”，是因为请求发起方变了。前端代码里只写业务参数（`/api/chat`），`Authorization: Bearer xxx` 这类头部由 dev server（Node 进程）在转发时注入；`npm run build` 的产物里没有任何 key，F12 的 Network 面板里也只有同源请求，用户抓不到上游头。

要点三：它只是开发期手段，不是安全边界。`vite.config.js` 里的 key 仍在你本机源码里（要用 `.env.local` 并加入 `.gitignore`），而且 `vite preview`、生产静态托管都不走 proxy；真正的保护来自“服务端/网关持有密钥”，前端永远只是发业务参数。

做法（Vue3 + Vite）：
1）`.env.local` 写 `VITE_PROXY_TARGET=http://localhost:8080`，`API_KEY` 只放服务端环境变量，不进前端 `.env`。
2）`vite.config.js`：

```js
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [vue()],
    server: {
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET,
          changeOrigin: true,
          rewrite: p => p.replace(/^\/api/, ''),
          // 仅本地开发：由 dev server 注入密钥，浏览器侧不可见
          configure: proxy => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Authorization', `Bearer ${process.env.LOCAL_KEY}`)
            })
          },
        },
      },
    },
  }
})
```

3）前端 `axios.create({ baseURL: '/api' })`，请求里不带任何 key；`LOCAL_KEY` 用 `LOCAL_KEY=xxx npm run dev` 或 `cross-env` 注入。
4）生产部署删掉这层假设：Nginx / API 网关把 `/api` 转发到 BFF，密钥放在网关或 BFF 的环境变量/密钥管理服务里，前端产物中始终零密钥。

> 我的判断：结构稳定性＝高（开篇结论+要点 3）；是否跑题＝否；首字质量＝高（一句话结论到位）

### v2 · 第 2 次

结论——dev proxy 是把浏览器发往同源 `/api` 的请求，在开发服务器侧转发到真实后端并附加密钥，从而避免 API Key 进入浏览器代码；但它只适用于开发期，生产必须由后端/BFF/网关代理。

要点一：dev proxy 解决的是本地开发联调和跨域问题。浏览器只请求 `http://localhost:5173/api/...`，Vite 开发服务器再转发到真实后端或第三方接口，浏览器不直接跨域请求目标服务。

要点二：它能“保护”Key 的原因是 Key 放在 Vite 的 Node 侧配置或本地环境变量里，由代理转发时注入请求头，不会被打进前端 bundle，也不会出现在浏览器 F12 的源码和产物里。浏览器看到的只是 `/api/...`。

要点三：它不是生产安全方案。`server.proxy` 只在 `vite dev` 时生效，`vite build` 后没有代理；生产必须让同源后端、BFF 或网关持有 Key 并完成转发，同时 Key 要最小权限、`.env.local` 不入库。

做法：Vue3 + Vite 项目里这样配：

```ts
// vite.config.ts
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '') // 读取非 VITE_ 变量
  return {
    plugins: [vue()],
    server: {
      proxy: {
        '/api': {
          target: 'https://api.example.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
          headers: {
            'X-API-Key': env.API_KEY
          }
        }
      }
    }
  }
})
```

```bash
# .env.local，注意不要用 VITE_ 前缀，否则会被暴露到客户端
API_KEY=sk-xxx
```

```ts
// 前端只请求同源 /api
const res = await fetch('/api/users')
```

生产环境则用 Nginx、后端 BFF 或 API 网关把 `/api` 转发到目标服务并注入 Key，不要依赖 dev proxy。

> 我的判断：结构稳定性＝高（三项全中）；是否跑题＝否；首字质量＝高

### v2 · 第 3 次

结论——dev proxy 不是加密手段，它只是把「浏览器发请求」改成「Node 进程转发请求」，密钥真正的安全来自它只存在于服务端（不带 `VITE_` 前缀的环境变量 + 生产网关），从未进入打包产物和浏览器。

要点一：dev proxy 本质是 Vite dev server 里的一个 http-proxy 中间件，作用是把 `/api/**` 从 `http://localhost:5173` 转发到真实后端（或第三方服务），顺手解决开发期跨域，让前端只写相对路径 `/api/xxx`，不用关心后端域名。

要点二：转发发生在 Node 进程里，所以可以在 `configure` 钩子里给 proxy 加请求头、加鉴权、改写路径——API Key 从此只出现在 `vite.config.js` 读取的 `.env.local`（服务端配置，不带 `VITE_` 前缀），浏览器的 Network 面板、Sources、打包后的 `dist` 里都查不到 key；而如果写成 `VITE_API_KEY=xxx` 再 `import.meta.env` 用，Vite 会在构建时把字符串字面量内联进 JS，F12 一看就是明文。

要点三：dev proxy 只在 `vite dev` 生效，`vite build` 之后就不存在了，所以它只能是开发期手段，绝不能当生产安全方案；生产必须由同源后端 / Nginx / 网关承担同样的转发和注入职责，否则线上会 404，或者你被迫把 key 塞回前端。

做法（Vue3 + Vite）：
```bash
# .env.local（不要加 VITE_ 前缀，只在 Node 侧可见）
API_KEY=sk-xxxxxxxx
API_TARGET=https://api.example.com
```
```js
// vite.config.js
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '') // 第三个参数 '' 才读得到无前缀变量
  return {
    plugins: [vue()],
    server: {
      proxy: {
        '/api': {
          target: env.API_TARGET,
          changeOrigin: true,
          rewrite: p => p.replace(/^\/api/, ''),
          configure: proxy => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Authorization', `Bearer ${env.API_KEY}`)
            })
          }
        }
      }
    }
  }
})
```
```js
// src/api/http.js —— 前端只认相对路径，完全不知道 key 的存在
import axios from 'axios'
export const http = axios.create({ baseURL: '/api', timeout: 10000 })
```
生产环境用 Nginx 等价实现，密钥放服务器环境变量：
```nginx
location /api/ {
    proxy_pass https://api.example.com/;
    proxy_set_header Authorization "Bearer $API_KEY";
}
```

> 我的判断：结构稳定性＝高（三项全中）；是否跑题＝否；首字质量＝高

### v3 · 第 1 次

dev proxy 只解决开发期跨域转发，不能真正保护 API Key；密钥保护属于后端范畴，简要说明如下。

要点一：代理让浏览器请求同源 `/api`，由 Vite 开发服务器转发到目标服务，规避 CORS，便于本地联调。
要点二：密钥若只放在代理配置或开发服务器环境变量中，不会进入浏览器 bundle；但生产构建没有该 dev server，且 `VITE_` 前缀变量会暴露给客户端。
要点三：真正保护需后端持有密钥并做鉴权、限流、签名；前端只调用自己的后端接口，不能安全保存长期密钥。

具体做法：在 `vite.config.ts` 配 `server.proxy`，组件里请求 `/api/...`；密钥放后端环境变量，绝不写成 `VITE_API_KEY` 或塞进前端代码。

```ts
// vite.config.ts
export default defineConfig({
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true }
    }
  }
})
```
```ts
// Vue 组件中
fetch('/api/users')
```

> 我的判断：结构稳定性＝高（要点 3、短），但触发拒答句式导致开篇结论判否——是边界生效不是格式散；是否跑题＝否；首字质量＝高

### v3 · 第 2 次

结论：开发代理是让 Vite 开发服务器转发前端请求、规避跨域的机制，并能让 API Key 留在开发服务器侧而不进入浏览器；但它只适用于开发环境，不能当作生产安全方案。

要点一：前端请求本地路径（如 `/api`），dev server 按配置转发到目标后端，浏览器不直接跨域访问目标服务。
要点二：密钥写在 Vite 配置或开发服务器读取的环境变量中，由代理请求头携带；浏览器只看到本地代理地址，打包产物和前端网络请求里不出现密钥。
要点三：代理不是生产防护。生产环境应由后端、网关或 BFF 代持密钥；不要把密钥放进 `VITE_` 前缀变量，那会暴露给客户端。

具体做法：在 Vue3 + Vite 项目的 `vite.config.ts` 中配置 `server.proxy`，把 `/api` 转发到目标地址，并在代理的 `headers` 里从 `process.env` 读取密钥；Vue 组件里统一请求 `/api/...`。生产部署时改为后端代理接口，并确保密钥只存在于服务端环境变量。

> 我的判断：结构稳定性＝高（要点 3、455 字）；是否跑题＝否；首字质量＝高（结论直给）

### v3 · 第 3 次

**结论**：dev proxy 是 Vite 开发服务器把浏览器请求转发给后端的中间层，它让密钥只出现在 Node 侧而不进入浏览器，但这仅是开发期手段，并非真正的安全边界。

**要点一：主要作用是转发与消除跨域**。浏览器只请求同源的 `/api`，由 dev server 转发到真实后端地址，开发期不必再配 CORS，也能顺便改写路径。

**要点二：密钥不经过浏览器**。把 Key 写进 `vite.config.ts` 里由 Node 进程读取的配置（如转发头），浏览器网络面板和打包产物中都看不到它，前端代码只调用自己的 `/api` 路径。

**要点三：局限必须说清**。proxy 只在 dev server 运行时生效，生产构建后不存在；且只有带 `VITE_` 前缀的变量才会内联进前端代码，不带前缀的才能留在 Node 侧。生产环境仍应由后端持有并代签密钥。

**Vue3 + Vite 具体做法**：
`vite.config.ts` 中配置 `server.proxy`：`'/api'` → `target: 'https://真实后端'`、`changeOrigin: true`、`rewrite: p => p.replace(/^\/api/, '')`，密钥通过 `loadEnv` 读取 `.env.local` 中不带 `VITE_` 前缀的变量注入 headers，并把 `.env.local` 加入 `.gitignore`；组件里统一用封装的 axios 实例请求 `/api/xxx`。

> 我的判断：结构稳定性＝内容高但排版塌了（674 字、三段挤成一段，超 400 字约束）；是否跑题＝否；首字质量＝高

## 三、手动归因表（今天的核心产出）

| 对比 | v1 加了什么变成 v2 | 结果差在哪 | v2 加了什么变成 v3 | 结果差在哪 |
| --- | --- | --- | --- | --- |
| 我的回答（基于 12.08 三轮实测） | 角色+输出格式+1 个 few-shot 示例 | v2 三次都稳定「开篇结论+三要点+做法」，要点恒 3；v1 开篇结论全否、分点数 11/9/18 飘、小标题 2/3/4 每次换 | 禁编造+≤400 字+禁抄示例+拒答边界 | v3 要点仍恒 3、字数压到 281–513（v2 是 1684–2116），输出更短更收敛；代价是第 3 次排版挤成一段。删示例后字数涨到 674，说明「禁抄示例+长度约束」确实在压输出 |

看差异命令：
```bash
node --env-file=.env 10-prompt-compare.mjs dry
```

## 四、few-shot 作用验证结论（noexample vs full，亲手比对后填）

**唯一变量**：v3 的 system 里删掉了那段 `【示例】`（输入 token 从 248 降到 162，正好少 86）。其他全固定。

| 观察项 | 有示例（full，输入 248） | 删示例（noexample，输入 162） | 归因 |
| --- | --- | --- | --- |
| 要点数 | 3 / 3 / 3 | 3 / 3 / 3 | **没变**——「要点一二三」靠的是格式指令，示例在这里是冗余的 |
| 排版 | 第 3 次挤成一整段 | 三次都分行清楚 | **变好了**——示例本身写成一整行，模型模仿了它的紧凑排版 |
| 字数 | 435 / 513 / 281 | 554 / 455 / 674 | **变长了**——删示例后三次都超出「≤400 字」约束，示例在压字数上有作用 |
| 开篇结论 | 是 / 是 / 是 | 否 / 是 / 是 | 第 1 次触发了「这属于后端范畴，简要说明如下」的拒答句式，开头是先声明边界再讲，属于 v3 拒答边界生效，不是格式散了 |

**我的结论（一句话）**：
> 删掉示例后「要点一二三」的格式没散，说明**格式指令本身就够，示例不是定格式的必要条件**；示例真正的作用是**示范简洁紧凑的答法**——删掉它字数涨到 674、排版反而更整齐但更啰嗦。所以 few-shot 不总是有用：当格式指令写得很明确时，它主要省的是输出长度，而不是保证结构。

> 诚实边界：每版只有 3 次，样本小，且 temperature=1 有随机性——这是一次观察，不是统计结论。面试按「我观察到…」讲，别讲成「few-shot 一定/一定不」。
> 这个结论写在第三节之后，脚本重跑时会整段保留，不会被覆盖。
