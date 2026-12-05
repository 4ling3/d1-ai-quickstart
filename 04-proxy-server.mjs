// D1 · 例 4：给前端页面用的最小后端代理
// 运行：node --env-file=.env 04-proxy-server.mjs，浏览器打开 http://localhost:3000
// 核心原则：API Key 只留在服务端，浏览器里永远看不到它。

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

// 1) 服务端启动时读一次 Key；没有就别启动，避免每个请求都失败。
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey) {
  console.error('缺少 DEEPSEEK_API_KEY：请先配置 .env');
  process.exit(1);
}

// 2) 创建 HTTP 服务。req 是请求，res 是响应。
const server = createServer(async (req, res) => {
  // 3) 首页：把 index.html 读出来原样返回给浏览器。
  if (req.method === 'GET' && req.url === '/') {
    const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  // 4) 聊天接口：只接受 POST /api/chat。
  if (req.method === 'POST' && req.url === '/api/chat') {
    // 5) Node 的 req 是流，要手动把各个 chunk 拼成完整字符串。
    let raw = '';
    for await (const chunk of req) raw += chunk;

    // 6) 解析前端传来的 JSON；用可选值兜底，坏请求直接 400，不让服务崩掉。
    let question = '';
    try {
      question = JSON.parse(raw || '{}').question ?? '';
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('请求体不是合法 JSON');
      return;
    }
    if (!question) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('缺少 question');
      return;
    }

    try {
      // 7) 由服务端带着 Key 去请求 DeepSeek；Key 不经过浏览器。
      const upstream = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'deepseek-flash',
          messages: [{ role: 'user', content: question }],
          thinking: { type: 'enabled' },
          reasoning_effort: 'high',
          stream: false,
        }),
      });

      // 8) 上游非 2xx：转成 502 回给前端，并把原文带上，方便排查余额/鉴权问题。
      if (!upstream.ok) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(await upstream.text());
        return;
      }

      // 9) 只把需要的字段回给前端，避免把上游完整响应（含内部字段）暴露出去。
      const data = await upstream.json();
      const answer = data.choices?.[0]?.message?.content ?? '';
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ answer }));
    } catch (err) {
      // 10) 网络异常也要给前端一个响应，否则页面会一直 pending。
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`服务端调用失败：${err.message}`);
    }
    return;
  }

  // 11) 其他路径统一 404。
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

// 12) 监听 3000 端口。生产环境应换成 HTTPS + 更完善的鉴权/限流。
server.listen(3000, () => console.log('已启动：http://localhost:3000'));
