# L3 学习讲义 · 流式 SSE + Python 对照 JS

> 日期：2026-12-07（按计划 L3，流式输出日）
> 目标：终端逐字打印；能说清「一次性 vs 流式」的差别；Python 用你已会的 JS 概念类比，加速掌握。

---

## 一、今天的主角：`09-stream.mjs`

### 运行命令（在 D1-AI快速上手 目录）

```bash
node --env-file=.env 09-stream.mjs          # 主线：流式逐字打印
node --env-file=.env 09-stream.mjs once     # 对照：一次性返回
node --env-file=.env 09-stream.mjs raw      # 对照：去掉 UTF-8 解码看乱码
node --env-file=.env 09-stream.mjs abort    # 对照：2 秒后中断，演示停止生成
node --env-file=.env 09-stream.mjs word     # 【动手】逐词模式：攒到标点再吐
```

### 它从上到下做了什么（逐段对照你的 JS 经验）

| 行 | 代码 | 类比你已会的 JS | 为什么这么做 |
| --- | --- | --- | --- |
| 1 | `stream: true` | 像 Vue 里从「等整个接口返回」改成「接 WebSocket 逐个 onmessage」 | 告诉服务端别攒着，生成一点发一点 |
| 2 | `fetch(...)` | 和 `01` 的 fetch 一模一样 | SSE 不是新协议，就是普通 POST + 长连接响应 |
| 3 | `response.body.getReader()` | 像拿到一个「数据水龙头」，每次 `read()` 放一点出来 | 响应体是 `ReadableStream`，不是完整数据 |
| 4 | `new TextDecoder()` | 类似 `new TextDecoder` 在浏览器里解码 Uint8Array | 字节变字符串，中文占 3 字节还可能被拆两块 |
| 5 | `buffer += ...; split('\n\n')` | 像解析一个被网络切断的 JSON 字符串，得自己拼帧 | SSE 消息用空行分隔，网络分块不按消息边界 |
| 6 | `line.startsWith('data:')` | 像过滤 WebSocket 里的特定事件类型 | SSE 每条消息以 `data:` 开头 |
| 7 | `payload === '[DONE]'` | 像收到 `close` 事件 | 服务端用 `[DONE]` 标记流结束 |
| 8 | `delta.content` | 像 `patch` / 差量更新，只给新增部分 | 每块只含新增文字，不是完整回答 |
| 9 | `process.stdout.write()` | 类似 `process.stdout.write` 在 Node 里不换行输出 | `console.log` 每次换行，做不出打字机效果 |
| 10 | `stream_options.include_usage` | 像请求头里加一个「把账单也带上」的开关 | 官方要求与 stream 同用，最后一块带 token 统计 |

### 三个实验，按这个顺序做

1. **先跑 `once`**：看整段回答一次出现，记下 `[耗时]`；
2. **再跑默认流式**：看字一个个冒出来，对比 `[首块延迟]`——这个数字远小于 once 的总耗时，就是流式的价值；
3. **跑 `raw`**：中文变成乱码（如 `浣犲ソ`），理解为什么必须要 `TextDecoder`；
4. **跑 `abort`**：2 秒后自动调 `controller.abort()`，流被掐断——这就是聊天页「停止生成」按钮的原理。

### 这个文件要不要抄写？按「理解 / 动手 / 练习」三档投入

> 之后所有学习内容都按这三档标注，顺序固定为 **理解 → 动手 → 练习**。

| 档位 | 对应内容 | 要做到什么 |
| --- | --- | --- |
| **理解** | fetch 配置、鉴权头、HTTP 报错、`stream_options.include_usage`；一次性 vs 流式对比表 | 看懂每行为什么在、能说清机制，不用背，用时查文档 |
| **动手** | 四条命令各跑一遍；逐字改逐词、换问题、加 abort、curl 直打 | 必须亲手跑 + 亲手改；资料纪律「只看不动手等于没看」 |
| **练习** | SSE 解析循环（拼帧 → `data:` → `[DONE]` → `JSON.parse` → `delta.content` → 输出）约 15 行 | 合上文件脱稿默写，直到不看注释能写完——面试现场考的就是这段 |

练法：先按「理解」过一遍 → 按「动手」跑四条命令并改一处 → 最后按「练习」合上文件默写核心 15 行，卡住再看、再默写。**能默写出来，这段就是你的了。**

---

## 二、一次性 vs 流式 对比表（背这张）

| 维度 | 一次性（`stream: false`） | 流式（`stream: true`） |
| --- | --- | --- |
| 首字延迟 | 高：要等模型生成完整段才返回 | 低：第一个 token 生成就推送，用户立刻看到字 |
| 连接时长 | 短：一次请求一次响应就断开 | 长：连接保持到 `[DONE]`，持续推送 |
| 数据格式 | 完整 JSON，`choices[0].message.content` | SSE 文本流，多块 `data: {...}`，每块 `choices[0].delta.content` |
| 错误恢复 | 简单：失败就整体重试，没有半成品 | 复杂：中途断线只拿到部分内容，要处理重连/重试/已输出部分 |
| 客户端复杂度 | 低：`await response.json()` 一步到位 | 高：要管流、解码、拼帧、停止按钮 |
| 用量统计 | `data.usage` 直接给 | `stream_options.include_usage` 后最后一块给 |
| 适用场景 | 分类、抽取、结构化输出等要完整结果的场景 | 聊天、长文生成等用户要即时反馈的场景 |
| 类比 | 点外卖等整桌菜做完一起端 | 菜做好一道端一道 |

**面试 30 秒话术**：
> 流式用 SSE，服务端生成一点推一点，首字延迟低、体验好；代价是客户端要处理分块、解码、断线重连，错误恢复比一次性复杂。一次性返回适合要完整结构化结果的场景。本项目聊天页用流式，报告结构化抽取用一次性。

---

## 三、Python 对照 JS：用你会的东西加速上手

> 核心思路：**Python 的语法你在 JS 里都见过，只是换了个写法**。不要从零记，用「对照表」迁移。

### 1. 数据类型对照

| 概念 | JavaScript | Python | 关键差异 |
| --- | --- | --- | --- |
| 变量 | `const x = 1` | `x = 1` | 不用声明关键字 |
| 字符串 | `'hi'` / `` `hi ${x}` `` | `'hi'` / `f'hi {x}'` | f-string 对应模板字符串 |
| 数组 | `[1, 2, 3]` | `list = [1, 2, 3]` | 叫 list，操作几乎一样 |
| 对象 | `{ a: 1 }` | `dict = {'a': 1}` | 叫 dict，键要引号 |
| 集合 | `new Set([1,2])` | `s = {1, 2}` | 花括号直接是 set，自动去重 |
| 布尔 | `true` / `false` | `True` / `False` | 首字母大写 |
| 空值 | `null` / `undefined` | `None` | 一个词搞定 |
| 注释 | `//` / `/* */` | `#` | 只有 `#` |

### 2. 控制流对照

```python
# Python                          # 对应的 JavaScript
if x > 0:                         if (x > 0) {
    print('正')                     console.log('正')
elif x == 0:                      } else if (x === 0) {
    print('零')                     console.log('零')
else:                             } else {
    print('负')                     console.log('负')
                                  }

for i in range(5):                for (let i = 0; i < 5; i++) {
    print(i)                        console.log(i)
                                  }

for item in list:                 for (const item of list) {
    print(item)                     console.log(item)
                                  }
```

**最大的坑**：Python 用**缩进**代替 JS 的大括号。缩进错了就是语法错误——你贴代码时缩进丢了会直接报错，这是最常见问题。

### 3. 函数与类对照

```python
# Python                          # 对应的 JavaScript
def greet(name, greeting='你好'):  function greet(name, greeting = '你好') {
    return f'{greeting}, {name}'     return `${greeting}, ${name}`
                                  }

class LLMClient:                  class LLMClient {
    def __init__(self, key):        constructor(key) {
        self.key = key                this.key = key
                                    }
    def chat(self, q):            chat(q) {
        return q                      return q
                                    }
                                  }
```

**关键差异**：

| JS | Python | 说明 |
| --- | --- | --- |
| `this` | `self` | 实例方法的第一个参数必须写 `self`，调用时不用传 |
| `constructor()` | `__init__()` | 构造函数名字固定 |
| `function` / 箭头函数 | `def` | 定义函数 |
| `return` | `return` | 一样 |

**资料点名的坑**（你已跑过 `00-python-basics.py` 第 8 节）：
```python
def bad_append(x, a=[]):    # 默认参数只创建一次，跨调用累积！
    a.append(x)
    return a
# bad_append('a') → ['a']；bad_append('b') → ['a','b']  ← 不是 ['b']

def good_append(x, a=None): # 正确写法：用 None 当哨兵
    if a is None:
        a = []
    a.append(x)
    return a
```

### 4. 异常处理对照

```python
# Python                          # 对应的 JavaScript
try:                              try {
    result = fetch_data()           const result = fetchData()
except HTTPError as e:            } catch (e) {
    print('HTTP 错误', e)            console.log('HTTP 错误', e)
except URLError as e:             } catch (e) {
    print('网络错误', e)             console.log('网络错误', e)
finally:                          } finally {
    cleanup()                       cleanup()
                                  }
```

### 5. 文件与 JSON 对照

```python
# Python                          # 对应的 JavaScript (Node)
from pathlib import Path          const fs = require('fs')
import json                       // JSON 是全局对象，不用 import

data = Path('config.json').read_text(encoding='utf-8')   // fs.readFileSync('config.json', 'utf-8')
obj = json.loads(data)            // const obj = JSON.parse(data)
text = json.dumps(obj)            // const text = JSON.stringify(obj)
```

### 6. async/await 对照（D5 晚上会用到）

```python
# Python                          # 对应的 JavaScript
import asyncio                    // JS 原生支持，不用 import

async def fetch(url):            async function fetch(url) {
    return await request(url)       return await request(url)
                                  }

results = await asyncio.gather(   const results = await Promise.all([
    fetch(url1),                    fetch(url1),
    fetch(url2),                    fetch(url2),
])                              ])
```

`asyncio.gather` = JS 的 `Promise.all`。**资料提醒**：`async` 不等于自动并发，就像 JS 里 `await` 一个接一个写也是串行的，要 `gather` / `Promise.all` 才并发。

### 7. 今天的 SSE 概念在 Python 里长什么样

JS 用 `ReadableStream.getReader()` 读流；Python 的 `urllib` 是按行读：

```python
with urllib.request.urlopen(req) as resp:   # 类似 fetch 拿到 response
    for raw_line in resp:                    # 类似 while (await reader.read())
        line = raw_line.decode('utf-8')      # 类似 TextDecoder
        if line.startswith('data:'):         # 一样的 SSE 解析规则
            payload = line[5:].strip()
            if payload == '[DONE]':
                break
            chunk = json.loads(payload)      # 类似 JSON.parse
            print(chunk['choices'][0]['delta'].get('content', ''), end='')
```

**协议和解析逻辑完全一样，只是「读流」的 API 不同**——这就是先学 JS 版再迁移到 Python 的好处。

---

## 四、今天的验收清单

- [ ] `09-stream.mjs` 默认模式逐字打印
- [ ] `09-stream.mjs once` 一次性返回，对比出首字延迟差别
- [ ] `09-stream.mjs raw` 看到乱码，理解 TextDecoder 的作用
- [ ] `09-stream.mjs abort` 2 秒后中断，能说出 `AbortController` 对应前端哪个按钮
- [ ] `09-stream.mjs word` 逐词吐出，能说出逐词版比逐字版多了哪三个坑（重置位置 / 判断对象 / 末尾残留）
- [ ] 能用自己的话说出对比表里「首字延迟 / 连接时长 / 错误恢复」三行
- [ ] Python 对照表过一遍：能说出 list/dict/set 对应 JS 的什么、`self` 对应 `this`、`gather` 对应 `Promise.all`

## 五、每日练习（资料要求）

1. **【动手】curl 直打 SSE 端点**，对照脚本输出。

   **PowerShell 用户（你的环境）用这一版**——已在本机实测通过：
   ```powershell
   curl.exe -N -X POST https://api.deepseek.com/chat/completions `
     -H "Content-Type: application/json" `
     -H "Authorization: Bearer 你的Key" `
     -d '{\"model\":\"deepseek-flash\",\"messages\":[{\"role\":\"user\",\"content\":\"数到5\"}],\"stream\":true}'
   ```
   两个坑都在这版里绕开了：① `curl.exe`（不是 `curl`）——PowerShell 把 `curl` 当成 `Invoke-WebRequest` 的别名，不认 `-N`，报「找不到参数 N」；② JSON 双引号要写成 `\"`——PowerShell 5.1 会把单引号里的裸 `"` 吃掉，发出去的 body 变成 `{model:deepseek-flash,...}`，服务端直接 400。用变量存 JSON 或 here-string 同样会被吃掉，只有 `\"` 转义有效。

   **cmd 用户**用讲义原式即可（cmd 里 `curl` 就是 curl.exe，单引号 JSON 原样传递）：
   ```bat
   curl -N -X POST https://api.deepseek.com/chat/completions -H "Content-Type: application/json" -H "Authorization: Bearer 你的Key" -d "{\"model\":\"deepseek-flash\",\"messages\":[{\"role\":\"user\",\"content\":\"数到5\"}],\"stream\":true}"
   ```
   `-N` 是禁用缓冲，让终端实时显示流——你能直接看到服务端推来的原始 `data:` 块。

   **校验技巧**：先用本地 echo 服务确认 body 没被吃掉——`curl.exe -s -X POST http://localhost:3799 -d '{\"a\":1}'`，服务收到 `{"a":1}` 才是对的。

2. **【动手】改逐字为逐词**：脚本已做成 `word` 模式，跑 `node --env-file=.env 09-stream.mjs word` 就能看效果。核心逻辑：
   ```js
   let wordText = '';                     // 声明在 while 外，不能每轮重置
   // ...在 delta.content 分支里：
   wordText += delta.content;
   if (/[，。！？；,.!?;]/.test(wordText)) {
     process.stdout.write(wordText);      // 攒到标点吐一整句
     wordText = '';
   }
   // ...在流结束后，把没标点的残留也吐出来：
   if (wordText) process.stdout.write(wordText);
   ```
   **三个坑**（旧写法全踩了）：① `wordText` 声明在 while 内 → 每块重置、丢字；② 用 `delta.content.includes` 判断 → 标点落在别的块里就漏判，要看累积后的 `wordText`；③ 末尾无标点的残留不吐 → 最后半句丢失。中文没有空格，按标点断句才有效。

---

## 六、提交

本地 commit（便携版临时方法）：

```bat
set GIT="C:\Users\x\AppData\Local\Programs\WorkBuddy\versions\5.12.3\resources\vendor\PortableGit\mingw64\bin\git.exe"
%GIT% add 09-stream.mjs L3-流式学习与Python对照JS.md
%GIT% commit -m "feat: l3 stream output with SSE"
```

42 天连续记录，今天别断。
