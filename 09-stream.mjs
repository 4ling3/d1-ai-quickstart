// D3 · 流式输出：用裸 fetch 读 SSE，让回答一个字一个字冒出来
// 运行：node --env-file=.env 09-stream.mjs
// 对照：node --env-file=.env 09-stream.mjs once     → 切回一次性返回，对比首字延迟
//       node --env-file=.env 09-stream.mjs raw      → 去掉 TextDecoder，看中文乱码
//       node --env-file=.env 09-stream.mjs abort    → 2 秒后中断，演示 AbortController
//       node --env-file=.env 09-stream.mjs word     → 逐词打印（攒到标点再吐）
// 验收：终端逐字打印；能答出「一次性 vs 流式」在首字延迟、连接时长、错误恢复上的差别
//
// 【JS 类比】01 脚本是「点外卖等整桌菜做完再端上来」(response.json() 一次拿全部)；
// 这里是「菜做好一个端一个」(ReadableStream 一块一块拿)。后端接口不变，只多了 stream:true。

// 1) 读 Key 并自检。SSE 同样要鉴权，Key 依旧只在本地。
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey || apiKey.startsWith('sk-在这里')) {
  console.error('缺少 DEEPSEEK_API_KEY：确认 .env 已填入真实 Key');
  process.exit(1);
}

// 2) 命令行参数：默认流式；传 once 切一次性；传 raw 演示不解码的乱码；
//    传 abort 演示中途停止（聊天页的「停止生成」按钮就是这个原理）。
//    这样一份脚本就能做「先整块、再流式、再中断」的对比实验，不用改代码。
const mode = process.argv[2] || 'stream';      // 'stream' | 'once' | 'raw' | 'abort' | 'word'
const isOnce = mode === 'once';
const isAbort = mode === 'abort';
const isWord = mode === 'word';                // 逐词模式：攒到标点再吐

// 2b) AbortController：一个「取消开关」。signal 传给 fetch，调用 abort() 就能掐断请求。
//     【JS 类比】前端点「停止生成」按钮 → 调 controller.abort() → 正在读的流立刻断开。
const controller = new AbortController();
if (isAbort) {
  setTimeout(() => {
    console.log('\n[用户点击停止] 2 秒到了，主动中断请求');
    controller.abort();
  }, 2000);
}

// 3) 请求体。stream:true 是关键开关：告诉服务端「别攒着，生成一点发一点」。
//    stream_options.include_usage 让最后一块带上 token 统计（官方文档要求与 stream 同时用）。
const body = {
  model: 'deepseek-flash',
  messages: [
    { role: 'system', content: '你是一位前端工程师，回答简洁、准确。' },
    { role: 'user', content: '内存泄漏该排查的点' },
  ],
  stream: !isOnce,                              // once 模式关掉流式，走老路做对照
  ...(isOnce ? {} : { stream_options: { include_usage: true } }),
};

// 4) 记开始时间，用来量「首字延迟」——流式的核心卖点就是这个词。
const startTime = performance.now();
let firstChunkAt = null;

// 5) 发请求。headers 与 01 完全一致；SSE 不是新协议，就是普通的 POST + 长连接响应。
let response;
try {
  response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: controller.signal,                 // 把取消开关交给 fetch
  });
} catch (err) {
  // 中断会抛 AbortError，这是「预期内的取消」，不是 bug。
  if (err.name === 'AbortError') {
    console.log('\n[已中断] 请求被取消，这就是聊天页「停止生成」的效果');
    process.exit(0);
  }
  throw err;                                   // 其他错误照常抛出
}

if (!response.ok) {
  console.error(`请求失败 HTTP ${response.status}:`, await response.text());
  process.exit(1);
}

// ============ 分支 A：一次性返回（对照组）============
if (isOnce) {
  const data = await response.json();           // 等整段生成完，一次解析
  console.log(data)
  const answer = data.choices?.[0]?.message?.content ?? '（空回复）';
  console.log('[回答]\n' + answer);
  console.log(`[耗时] 全部内容一次到达，用时 ${Math.round(performance.now() - startTime)} ms`);
  console.log('[用量]', JSON.stringify(data.usage ?? {}));
  process.exit(0);
}

// ============ 分支 B：流式返回（主线）============
// 6) response.body 是一个 ReadableStream（可读流）：不是完整数据，而是数据的「水龙头」。
//    getReader() 拿到读取器，每次 read() 取一块 { done, value }。
//    【JS 类比】像 Vue 里接 WebSocket 的 onmessage，服务端推一点、你收一点。
const reader = response.body.getReader();

// 7) TextDecoder 把二进制字节(Uint8Array)按 UTF-8 解码成字符串。
//    一个中文可能占 3 个字节，还可能被拆在两块里——直接 String(value) 会乱码。
//    raw 模式故意用 latin1 解码，你就能亲眼看到「涓釜...」这类乱码。
const decoder = new TextDecoder(mode === 'raw' ? 'latin1' : 'utf-8');

// 8) buffer 存「收到但还没凑成完整一行」的碎片。
//    网络分块不看内容边界：一块可能半行、一块可能三行，必须自己拼。
let buffer = '';
let fullText = '';
let wordText = '';                            // 逐词模式：攒着没吐出的半句
let usage = null;
let finished = false;

console.log('[思考过程]（若有）');

// 9) 循环读流，直到服务端关闭连接（done=true）。
while (!finished) {
  let readResult;
  try {
    readResult = await reader.read();           // 阻塞等待下一块数据
  } catch (err) {
    // 流读到一半被 abort，read() 会抛 AbortError：这是预期的，收尾退出。
    if (err.name === 'AbortError') {
      console.log('\n[已中断] 生成到一半被取消，已收到的内容保留');
      break;
    }
    throw err;
  }
  /**
   * readResult: {
  done: false,
  value: Uint8Array(624) [
    100,  97, 116,  97,  58,  32, 123,  34, 105, 100,  34,  58,
     34,  57,  55, 102,  97,  99,  99,  54,  56,  45,  56,  55,
     97,  54,  45,  52,  50,  57,  56,  45,  97, 101,  53,  55,
     45, 100,  53,  49, 102,  99,  57,  98,  50,  52, 102,  56,
     50,  34,  44,  34, 111,  98, 106, 101,  99, 116,  34,  58,
     34,  99, 104,  97, 116,  46,  99, 111, 109, 112, 108, 101,
    116, 105, 111, 110,  46,  99, 104, 117, 110, 107,  34,  44,
     34,  99, 114, 101,  97, 116, 101, 100,  34,  58,  49,  55,
     57,  54,  54,  51,
    ... 524 more items
  ]
}
   */
  const { done, value } = readResult;
  if (done) break;                              // 流结束，退出循环

  if (firstChunkAt === null) {
    firstChunkAt = performance.now();           // 记下第一块到达的时刻
    console.log(`[首块延迟] ${Math.round(firstChunkAt - startTime)} ms ← 流式的价值就在这里`);
  }

  // 10) 解码并拼进 buffer。{ stream: true } 表示「后面还有字节，别提前收尾」，
  //     否则一个被拆开的中文字符会被解成两个乱码。
  buffer += decoder.decode(value, { stream: true });

   
  // 11) SSE 约定：每条消息以空行分隔，形如 "data: {...}\n\n"。
  //     按空行切，最后一段可能不完整，放回 buffer 等下一块补齐。
  const events = buffer.split('\n\n');
  /**
   *  events= [
  'data: {"id":"97facc68-87a6-4298-ae57-d51fc9b24f82","object":"chat.completion.chunk","created":1796634308,"model":"deepseek-flash","system_fingerprint":"bc19ba97cbe016479903222bb1578db6","choices":[{"index":0,"delta":{"content":"\\n","reasoning_content":null},"logprobs":null,"finish_reason":null}],"usage":null}',
  'data: {"id":"97facc68-87a6-4298-ae57-d51fc9b24f82","object":"chat.completion.chunk","created":1796634308,"model":"deepseek-flash","system_fingerprint":"bc19ba97cbe016479903222bb1578db6","choices":[{"index":0,"delta":{"content":"4","reasoning_content":null},"logprobs":null,"finish_reason":null}],"usage":null}',
  'data: {"id":"97facc68-87a6-4298-ae57-d51fc9b24f82","object":"chat.completion.chunk","created":1796634308,"model":"deepseek-flash","system_fingerprint":"bc19ba97cbe016479903222bb1578db6","choices":[{"index":0,"delta":{"content":".","reasoning_content":null},"logprobs":null,"finish_reason":null}],"usage":null}',
  ''
]
   */
  buffer = events.pop();//将本次获取的数据中最后一段数据回存到buffer中，最后一段数据可能是半截数据或空串，留到下一次拼凑成完整的数据

  // 12) 逐个事件处理。一个网络块里可能有多条 SSE 消息，所以要循环。
  for (const event of events) {
    // 13) 只认 "data:" 开头的行；注释行、空行直接跳过。
    for (const line of event.split('\n')) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();     // 去掉 "data:" 前缀和空格

      // 14) 结束标志：服务端发 data: [DONE] 表示回答生成完毕。
      if (payload === '[DONE]') {
        finished = true;
        break;
      }

      // 15) 其余是 JSON 块。结构：choices[0].delta 里是本块新增的片段。
      //     【JS 类比】delta 就是「这一帧新增的文字」，不是完整回答。
      const chunk = JSON.parse(payload);
      const delta = chunk.choices?.[0]?.delta ?? {};
      usage = chunk.usage ?? usage;             // 最后一块带 usage，先存着

      // 16) 思考模式下 reasoning_content 先流式输出，之后才是正式 content。
      if (delta.reasoning_content) {
        process.stdout.write(delta.reasoning_content);
      }
      if (delta.content) {
        if (isWord) {
          // 【动手练习·逐词模式】把增量攒起来，遇到标点再吐一整句。
          // 关键：判断要看累积后的 wordText，不能只看当前块 delta.content——
          // 标点常落在下一块里，只看当前块会漏判，把半句话吞掉。
          wordText += delta.content;
          if (/[，。！？；,.!?;]/.test(wordText)) {
            process.stdout.write(' ')
            process.stdout.write(wordText);    // 吐一个词/短句，不换行
            wordText = '';                     // 清空，重新攒
          }
        } else {
          // 17) 默认逐字：process.stdout.write 不换行，才能一个字接一个字打印。
          process.stdout.write(delta.content);
        }
        fullText += delta.content;             // 完整文本照常记录，供末尾统计
      }

      // 18) finish_reason 非 null 表示这块是最后一块内容（usage 常附在这块）。
      if (chunk.choices?.[0]?.finish_reason) {
        console.log(`\n[停止原因] ${chunk.choices[0].finish_reason}`);
      }
    }
    if (finished) break;
  }
}

// 19) 收尾：把流里残留的字节解完（应对最后一块被拆开的字符）。
buffer += decoder.decode();

// 19b) 逐词模式：最后一段若没遇到标点，wordText 里还有残留，必须吐出来，否则丢字。
if (isWord && wordText) {
  process.stdout.write(wordText);
}

console.log('\n[回答结束]');
console.log(`[总耗时] ${Math.round(performance.now() - startTime)} ms`);
console.log(`[字数] ${fullText.length} 字`);
console.log('[用量]', JSON.stringify(usage ?? {}));

// 20) 面试话术锚点：把上面每一步能讲清楚，D3 就过关了。
//     首字延迟：流式先出第一个字，一次性要等全部生成完。
//     连接时长：流式长连接持续推送，一次性短连接一次返回。
//     错误恢复：流式中途断线只能拿已收到的部分，要重连/重试；一次性失败可整体重试。
