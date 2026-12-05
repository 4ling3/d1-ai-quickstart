# D2 · Python 环境 + Git 最小集清单

> 目标：今天结束后「Python 脚本能跑、3 轮对话记得第 1 轮、仓库 push 成功」。

---

## A0. Python 基础（40 分钟，从今天起正式加入）

> Python 是学完 D1 后才决定加入学习项的，从今天（12.05）起正式排入计划，不倒推、不算欠账。资料要求「不要跳过环境直接写业务代码」，所以先把基础打牢，再做后面的调用类。

```bash
python 00-python-basics.py       # 9 节基础练习，逐行中文注释，无 Key 也能跑
```

运行后应该看到 9 个 `=== 数字. 主题 ===` 段落，最后一行是完成提示。

**怎么学**（不是跑完就算）：

1. 先跑一遍看输出，再逐节读注释，把看不懂的那节单独抄一遍代码改数字重跑；
2. 重点验证第 8 节的坑——`bad_append` 第二次会累积成 `['a','b']`，`good_append` 才是干净的 `['b']`；
3. 把 `greet()` 改成你自己的函数（比如算 token 费用），能改通就过关。

**达标**：能不看注释说出 list 和 dict 的区别、set 为什么能去重、`if` 的缩进为什么是语法；能自己写出一个带参数和返回值的函数。

---

## A. Python 虚拟环境 venv / pip（30 分钟）

```bash
python --version                 # 确认 3.9+
python -m venv .venv             # 建虚拟环境
```

激活虚拟环境（二选一）：

```bat
:: Windows cmd
.venv\Scripts\activate
```

```bash
# Git Bash / PowerShell（PowerShell 用 .venv\Scripts\Activate.ps1）
source .venv/Scripts/activate
```

本周脚本只用标准库，**不需要装包**。等第 6 周加 FastAPI 时再 `pip install -r requirements.txt`。

```bash
python 07-python-llm.py          # 应打印 [回答] 和 [用量]
pip freeze > requirements.txt   # 导出依赖（现在是空文件，正常）
```

资料提醒的四个坑：

1. 缩进就是语法，别混 Tab 和空格；
2. `def f(a=[])` 的默认参数会跨调用累积；
3. 包管理是 `venv + pip`，不是 npm；
4. `async` 不等于自动并发，要 `asyncio.gather`（D5 晚上做）。

---

## B. Git 40 分钟（今晚）

在 `D1-AI快速上手` 目录里依次执行：

```bash
git init
git add .gitignore 00-python-basics.py 07-python-llm.py 08-multi-turn.mjs d2-config.json D2-Git清单.md
git status                      # 确认 .env 不在待提交列表里
git commit -m "feat: d2 multi-turn and python basics"
```

建远程仓库并推送（把地址换成你自己的）：

```bash
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git branch -M main
git push -u origin main
```

**两条硬规矩**：

- `.env` 已在 `.gitignore`，`.venv/`、`__pycache__/` 也已加入。提交前用 `git status` 再确认一次，密钥推到公开仓库会被扫到盗刷。
- 提交信息写「做了什么」，用 `feat: ` / `fix: ` / `docs: ` 前缀，不要写 `update`。

---

## C. 42 天连续提交记录（从今天开始）

| 天 | 日期 | 提交内容 | 完成 |
| --- | --- | --- | --- |
| D2 | 12.05 | `feat: d2 multi-turn and python basics` | [ ] |
| D3 | 12.06 | `feat: stream output with SSE` | [ ] |
| D4 | 12.07 | `docs: prompt v1 v2 v3 comparison` | [ ] |
| D5 | 12.08 | `feat: chat page v0.1 and async gather` | [ ] |
| D6 | 12.09 | `feat: stream rendering and weekly review` | [ ] |
| D7 | 12.10 | 休息，可不提交 | — |

> 资料里 Git 的五个插入点：今天 init/push；D9 分支与 PR 并制造一次冲突；D17 `.gitignore` + README 模板；D38 最小 GitHub Actions；D45 作品集仓库整理。

---

## D. 今天的验收（三项）

- [ ] `python 00-python-basics.py` 跑完 9 节（Python 入门第一节）
- [ ] `python 07-python-llm.py` 打印出 `[回答]` 和 `[用量]`
- [ ] `node --env-file=.env 08-multi-turn.mjs` 第 2、3 轮答出「小庆」和「前端开发者」
- [ ] `git status` 干净，远程仓库能看到本次提交

跑不通就先看 `[失败]` 行；把报错原样发我，我按 D1 那套报错表继续补。
