# L9 · 聊天页 v2（Markdown + 高亮 + 断网）+ Git 分支/PR/冲突

> 计划日：12.13（周日）。产出：`L9-chat.ts/html/server` + 一次 Git 分支→冲突→合并（你自己执行）。
> 排期：L9 **没有对应的新背诵题**（L8 是 Q20、下一批 L11 是 Q24/Q25），今晚**二刷 Q20【融入项目】段** + Git 快答，不硬塞新题。
> 前提：L6 的 TS 类型化聊天页已完成；本篇在它基础上升级三点，不动类型契约（types.ts 原样复用）。

---

## 环境 & 仓库现状（今天实测）

| 项 | 值 |
| --- | --- |
| Node | v22.23.4；zod 4.6.7（上一天装的，今天不用） |
| Git 仓库 | **在 `D1-AI快速上手/` 子目录**，不是工作区根目录 |
| remote | `origin https://github.com/4ling3/d1-ai-quickstart.git` |
| 当前分支 | `main`，最新提交 `a5de5db`（D4 完成） |
| 未提交 | L5/L6/L8 全部产物 + 速记卡2/3 修改（见 `git status`） |

> 重要：**baseline 停在 D4**，L5–L8 的东西都还没进 Git。所以 Git 环节第 0 步就是先把它们提交成一个干净的基线，再开分支——否则分支上会带着一堆未提交文件，冲突演练会乱。

---

## 三档目标

| 档 | 内容 | 验收 |
| --- | --- | --- |
| **【理解】** | 为什么 Markdown 渲染是 XSS 重灾区；`innerHTML` 与 `textContent` 的分界；极简高亮为什么用 span+文本节点；Git 冲突的本质（同一行两人各改一次） | 能讲清"模型输出的 ``` 代码块绝不拼 innerHTML"；能用大白话解释冲突为什么发生 |
| **【动手】** | 跑通聊天页 v2（贴代码块看高亮 + 发恶意 `<img onerror>` 看它只显示文字）；Git 亲手走完 commit→开分支→制造冲突→解决→合并 | 有高亮截图；`git log --graph` 能看到分叉与合并 |
| **【练习】** | 默写极简渲染骨架（split ``` → createTextNode → span 高亮）；默写 Git 冲突四步；二刷 Q20 | 合上资料写出渲染 3 行核心 + 冲突 4 命令 |

---

## 【理解】一、Markdown 渲染为什么危险

模型输出是**不可信数据**。如果你这样渲染：

```js
body.innerHTML = md; // 危险！模型输出 <img src=x onerror=alert(1)> 就执行了
```

`onerror` 会真跑。这就是 L5 那条 XSS 实验的原理，只不过 L5 我们**根本不解析 HTML**（全用 textContent）所以安全；今天要**渲染 Markdown**，危险就回来了。

**安全做法**：自己写一个只认两种语法的极简解析器，输出全部是 DOM 节点：

| 语法 | 解析方式 | 写入方式 |
| --- | --- | --- |
| `**粗体**` | `split(/(\*\*[^*]+\*\*)/)` | 粗体段 → `<b>` + `textContent`；其余 → `createTextNode` |
| ` ```code``` ` | 正则提取代码块 | `<pre><code>` + 逐行 `createTextNode` |
| JS 关键字高亮 | `split(/(\b[A-Za-z_$][\w$]*\b)/)` 拆词 | 命中关键字 → `<span class="kw">` + `textContent` |

全程 `createElement` / `createTextNode` / `textContent`，**代码里搜不到 innerHTML**（我已实测：编译产物里 3 处 innerHTML 都是"绝不 innerHTML"的注释）。

> 为什么不用 markdown-it / highlight.js 大库？计划明确"先只支持代码块和粗体，别一上来装大库"——手写这 30 行才能讲清底层，面试问"Markdown 渲染怎么防 XSS"你能答到文本节点这一层。

## 【理解】二、断网提示为什么要分两种错误

`request()`（`types.ts`）里 `if (!res.ok) throw new Error('HTTP ...')` 只覆盖了**HTTP 错误**（4xx/5xx）。但断网/DNS 失败时，`fetch` 直接抛 `TypeError: Failed to fetch`——不走 `res.ok` 那条路。所以前端 catch 要分开：

```ts
const msg = e instanceof TypeError ? '网络请求失败：检查网络或后端' : e.message;
```

再加 `window.addEventListener('offline'/'online')` 显示状态栏——这就是"断网有提示不白屏"。

## 【动手】三、跑通聊天页 v2（我已在你的环境验证）

```bash
cd D1-AI快速上手
npm run typecheck   # 零错误
npm run build       # 生成 L9-chat.js + types.js
node --env-file=.env L9-chat-server.mjs
# 浏览器开 http://localhost:3000
```

**验收动作**（亲手做）：
1. 发 `用 JS 写: const a = 1; function f(){ return a; } 并加粗 **重点**` → AI 回复里的 `const`/`function`/`return` 是紫色，`重点` 加粗。
2. 发 `<img src=x onerror=alert(1)>` → 页面上只显示这串文字，**没有弹窗、没有图片加载**（XSS 被挡）。
3. 断开网络（或把 server 停了）再发 → 顶部状态栏红字提示，不是白屏。

我已实测的验证结果：类型检查零错误、编译成功、server 语法 OK、编译产物零 innerHTML、`<img onerror>` 按文本节点处理不执行。

---

## 【动手】四、Git 分支 → 冲突 → 合并（你自己执行，我不代操作）

> 为什么我不帮你执行：这是你的真实仓库、有未提交内容，且 push 曾遇 `schannel` SSL 问题——Git 写操作必须你亲手来，出了错你也得会自己救。我只给命令和预期输出。

### 第 0 步：提交干净基线（把 L5–L8 产物入库）

```bash
cd C:/Users/x/WorkBuddy/2026-12-04-13-50-29/D1-AI快速上手
git status                       # 先看清楚有哪些待提交
git add .gitignore *.md *.py *.mjs *.ts *.html *.js package.json package-lock.json
git commit -m "feat: L5-L8 chat, XSS, async, typing and zod"
```

> `.env` 已在 `.gitignore` 里，`git add .` 也不会传 Key——但上面的显式列文件更稳。确认 `git status` 干净再往下。

### 第 1 步：开功能分支，改一行

```bash
git checkout -b feature/chat-v2
# 改 L9-chat.html 的 <h1> 那行，比如把 "聊天页 v2" 改成 "聊天页 v2 (feature)"
git add L9-chat.html
git commit -m "feat: rename title on feature branch"
```

### 第 2 步：切回 main，改**同一行**（制造冲突）

```bash
git checkout main
# 把 L9-chat.html 的同一行 <h1> 改成别的内容，比如 "聊天页 v2 (main)"
git add L9-chat.html
git commit -m "docs: rename title on main"
```

### 第 3 步：合并，故意触发冲突

```bash
git merge feature/chat-v2        # 预期：CONFLICT，提示 L9-chat.html 有冲突
git status                       # 看到 "both modified: L9-chat.html"
```

打开 `L9-chat.html`，会看到 `<<<<<<< HEAD` / `=======` / `>>>>>>> feature/chat-v2` 三段。手动编辑成你想要的样子（比如保留两边的描述），**删掉那三行标记**，然后：

```bash
git add L9-chat.html             # 告诉 Git 冲突已解决
git commit                       # 完成合并提交（会带 merge 信息）
git log --graph --oneline -8     # 应看到分叉再合并的图
```

### 第 4 步：提 PR（可选，看你网络）

```bash
git push origin main             # 若 schannel SSL 报错，重试或按之前手动 push 的方式
git push origin feature/chat-v2
# 去 GitHub 仓库页面 → Pull requests → New pull request → base:main compare:feature/chat-v2
```

> **达标**：`git log --graph` 能看到分支合并；PR 记录里能看到这次冲突解决。**如果 push 因网络失败**：本地的分支→冲突→合并已经完整演练过，目标是"能独立走完分支→PR→合并"——PR 这步标注"本地已完成、push 受网络所限"也是诚实的（真实性边界）。

### 常见报错

| 报错 | 根因 | 处理 |
| --- | --- | --- |
| `CONFLICT (content): Merge conflict` | 正常，就是你要的 | 编辑文件删标记 → `git add` → `git commit` |
| `error: you need to resolve your current index first` | 冲突没解决就想切分支 | 先 `git add` + `git commit` 收尾 |
| `schannel: failed to receive handshake` | 网络层 SSL（之前遇过） | 重试；或用你之前手动 push 成功过的方式；不影响本地演练 |
| `fatal: not a git repository` | 在工作区根目录跑的 | 必须 `cd D1-AI快速上手` |

---

## 【练习】五、默写 + 背诵

### 手写 1：极简渲染骨架（3 行核心，必默）

```js
const parts = text.split(/(\*\*[^*]+\*\*)/);        // 粗体拆段
if (bold) { const b=document.createElement('b'); b.textContent=part.slice(2,-2); } // 文本节点写入
// 代码块：正则提取 → <pre><code> → 逐行 createTextNode + <span class=kw> 高亮
```

- **写错会怎样**：用 `innerHTML` → `<img onerror>` 执行（XSS）；直接 `textContent` 整个字符串 → 粗体/代码块不生效（这是 L6 的局限，L9 要升级它）。

### 手写 2：Git 冲突四步（必默）

```
切分支改一行 → 切回 main 改同一行 → merge 触发冲突 → 删 <<<<<< 标记 + git add + git commit
```

### 背诵：Q20 二刷（融入项目段）+ Git 快答

- **Q20 融入项目**（30 秒）：结构化输出两层——编译期类型（TS interface / Python TypedDict）给提示但运行时消失；运行时校验拦不可信数据（JS zod `safeParse` / Python 手写 `validate`），失败喂回错误重试。检验影像归一场景：两家返回结构不一，归一后每条记录过同一 schema，缺字段/类型错当场拦。
- **Git 快答**：「冲突怎么发生的？」→ 两个分支改了同一行，Git 无法自动选，交给人判断。「怎么解决？」→ 编辑文件删标记 → `git add` → `git commit`。

### 诚实边界

- 聊天页 v2 的渲染是我手写的极简版（只认粗体+代码块），**没用 markdown-it/highlight.js**，别在面试说"用了专业库"。
- Git 分支/冲突是你**本地亲手演练**的；push/PR 若因网络没成功，说"本地完整走完、push 受网络所限"，不说成"已提 PR 合并"。

---

## 和项目的连接

Markdown 安全渲染对应你真实项目里"双 AI 识图结果归一"的另一面：识别结果里有 HTML/Markdown 混排，进页面前必须**当成不可信数据清洗**，不能因为"内容来自自家 AI"就 `innerHTML` 直接塞——这正是 L5 XSS 实验 + L9 Markdown 渲染要守的底线。面试讲"前端 AI 应用的安全意识"时，这条链（不信任模型输出 → 文本节点渲染 → 法定场景人在回路）是很强的证据。
