# L8 · zod 结构化输出（JS 版）+ 与 Python 手写校验对照

> 定位：L6 已把「TS 类型 + Python typing + Python 结构化输出（解析/校验/重试）」做完，L8 的 Python 部分已覆盖；**今天补上计划 L8 的另一半——JS 版用 zod 做结构化输出**。上一轮你问过「zod 是什么」，今天亲手跑一遍，把概念变成肌肉记忆。
> 排期：今晚背 **Q20 Output Parser【融入项目】段**（L8 排期题，L6 已首背，今天二刷巩固）。
> 时间：2026-12-12（周六）。产出：`11-zod-validate.mjs`。

---

## 环境（已实测）

| 项 | 值 | 说明 |
| --- | --- | --- |
| Node | v22.23.4 | 你的终端 |
| zod | **4.6.7**（v4） | 已装进本项目 `node_modules`，`npm install` 装的 |
| npm 脚本 | `npm run zod` | package.json 里加的快捷命令 |

> zod v3 → v4 API 有差异（v4 的 `error` 是 `error.issues` 数组，每项有 `path` / `message`）。讲义和脚本都按你装的 **v4** 写，别抄网上 v3 老教程的 `error.errors`。

---

## 三档目标（今天怎么投入）

| 档 | 内容 | 验收 |
| --- | --- | --- |
| **【理解】** | zod 补的是「TS 类型编译后消失」的洞；`schema` 一份定义两处用（运行时 `parse` + 编译期 `z.infer`）；`safeParse` 为什么不抛异常 | 能脱稿讲清：为什么 `res.json() as Report` 不可信、zod 在哪一步拦 |
| **【动手】** | 亲手跑 3 种情况：正常 JSON 通过 / 坏结构被拦 / 失败重试一次；亲手改一处（把 `temp` 范围改严，造坏数据看报错字段） | 有你自己的改动痕迹；能贴图说明 `issues[0].path` 指向哪个字段 |
| **【练习】** | 脱稿默写 zod 三件套骨架（`z.object` → `safeParse` → `z.infer`）；背 Q20 融入项目段 | 合上资料 6 行写出骨架；口述「JS zod / Python validate 是同一思路的两种实现」 |

---

## 【理解】zod 解决什么问题（一句话 + 一张对照）

TS 的 `interface` / `as T` 编译成 JS 后**完全消失**。`const r = await res.json() as Report` 只是"骗编译器相信它是 Report"——运行时少个字段、类型错一个，照样通过。而 API 返回、模型输出都是**不可信数据**，需要一道运行时门。

zod 就是这道门，且**一份 schema 两处用**：

| 动作 | zod API | 作用时刻 |
| --- | --- | --- |
| 声明数据形状 | `z.object({...})` | 写一次 |
| 运行时校验 | `schema.parse(data)` / `schema.safeParse(data)` | 运行时真拦 |
| 反推 TS 类型 | `z.infer<typeof schema>` | 编译期提示，不用另写 interface |

### 和 L6 的 Python 手写校验对照（今天的核心洞察）

| 今天 JS（zod 库） | L6 Python（你手写） | 作用 |
| --- | --- | --- |
| `const S = z.object({ device: z.string(), temp: z.number().min(0).max(300) })` | `REPORT_SCHEMA = {'device': str, 'temp': int}` | 声明 schema |
| `S.safeParse(data)` | `validate(data, REPORT_SCHEMA)` | 运行时校验，返回成功/错误 |
| `type Report = z.infer<typeof S>` | `class Report(TypedDict)` | 静态类型 |
| `r.error.issues[0].path` 指出坏字段 | `errors.append(f'字段{field}...')` | 告诉你是哪个字段错了 |

**结论**：你不是"没用过 zod 只会 Python"——你是**用 Python 手写把 zod 的机制实现了一遍**。今天用真 zod 跑通，就等于把同一个思路的两种实现都握在手里了。面试讲这个，比只会调库的人更能讲清底层。

---

## 【动手】分步清单（照着做，每步都有预期）

### 步骤 1：跑通脚本的三种情况

```bash
cd D1-AI快速上手
npm run zod
```

脚本会依次演示（你先看懂输出，再自己改）：

1. **正常样例**：`temp: 78` → `safeParse` 返回 `success: true`，打印校验后的数据。
2. **坏样例**：`temp: 999`（超范围）+ `result: '未知'`（不在枚举里）→ `success: false`，打印 `issues[].path` 和 `message`。
3. **重试**：模拟模型第一次返回坏结构、第二次返回好结构，展示"把错误喂回去 → 再解析"的循环（和 Python 版 `ask_structured` 的重试骨架一一对应）。

### 步骤 2：亲手改一处（必须做）

打开 `11-zod-validate.mjs`，找到 schema 里的 `temp: z.number().min(0).max(300)`：

- 把 `max(300)` 改成 `max(100)`；
- 在坏样例里把温度设成 `150`；
- 重跑 `npm run zod`，确认报错 `issues[0].path` 指向 `temp`、`message` 说超上限。

> 这一步对应 Python 版你加 `temp` 范围规则那次动手——两边都在练"改约束 → 看拦截"。

### 步骤 3：故意制造类型错（理解 infer）

在脚本末尾取消注释这段（或自己写）：

```ts
// bad.ts（仅示意，别存进 .mjs）
type Report = z.infer<typeof ReportSchema>;
const bad: Report = { device: 'TS7001', result: '合格', temp: '78' }; // temp 写成字符串
```

用 `npx tsc --noEmit ...` 检查会报类型错——证明 `z.infer` 反推出的类型和 `safeParse` 的运行时校验是**两道独立的门**：一个管编译期，一个管运行时。

> 若嫌单独建文件麻烦，这一步看讲义即可（属【理解】），重点是记住"编译期和运行时是两道门"。

---

## 报错速查表

| 现象 | 根因 | 正解 |
| --- | --- | --- |
| `error.errors is not an array` | 抄了 zod v3 教程 | v4 用 `error.issues`，不是 `error.errors` |
| `safeParse` 不抛异常却以为校验没生效 | `safeParse` 设计就是返回结果对象 | 看 `result.success`，别用 `try/catch` 等它抛；要抛就用 `parse()` |
| `issues[0].path` 是空数组 | 错误在根对象（如整体不是 object） | 正常现象；字段级错误 path 才是 `['temp']` |
| `Cannot find module 'zod'` | 没装或不在项目目录 | 在项目根目录 `npm install zod`，确认 `node_modules/zod` 存在 |
| `z.infer` 报 `Cannot find namespace` | 在 .mjs 里写了 TS 语法 | `z.infer` 是 TS 语法，要在 `.ts` 里用；`.mjs` 里只能用运行时 `safeParse` |

---

## 【练习】口述验收（对着录音讲）

1. **30 秒话术**：「结构化输出分两层——编译期用类型（TS 的 interface / Python 的 TypedDict）给编辑器提示，但这层运行时会消失；真正拦不可信数据靠运行时校验。JS 侧我用 zod 的 `safeParse`，从 `issues.path` 拿到坏字段；Python 侧我手写了等价的 `validate`。两个思路一样：声明 schema → 校验 → 失败把错误喂回去重试。」
2. **快答**：「TS 类型能不能代替运行时校验？」→ 不能，编译后消失。
3. **诚实边界**：今天 zod 是**真装真跑**（JS 侧结构化输出做过）；Python 侧是**手写实现**不是装 pydantic/zod 库。两段都真实，别把 Python 手写说成"用了校验库"。数字只说趋势。

---

## 和项目的连接（融入项目，晚上背这段）

检验影像识别结果归一时，两家服务返回的 HTML/Markdown 结构不一致——先用 zod 式的 schema 约束"归一后每条记录该有哪些字段"（设备编号/检验项/数值/结论），再 `safeParse` 拦住缺字段或类型错的记录，让检验员只核对差异而不是清洗脏数据。这是**把结构化输出用在真实数据清洗场景**，不是玩具 JSON。

> 真实性提醒：个人项目里用的是**模拟数据 + 自己定义的 schema**，没接真实讯飞/腾讯 API、没搬公司数据。
