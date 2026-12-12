// L9 · 聊天页 v2 后端：和 L6-chat-server.mjs 几乎一样，只把静态资源换成 v2 的三个文件
// 前置：先编译 TS（npm run build，但 build 脚本只编译 L6-chat.ts，需另加 L9-chat.ts——见 package.json）
// 运行：node --env-file=.env L9-chat-server.mjs，浏览器打开 http://localhost:3000
// 核心原则不变：API Key 只在服务端，浏览器永远看不到。

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { isMessage } from './types.js'; // 前后端共用同一份类型契约

const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey) {
  console.error('缺少 DEEPSEEK_API_KEY：请先配置 .env');
  process.exit(1);
}

// 静态文件白名单：只允许 v2 需要的三个文件，防 ../ 路径穿越。
const STATIC = {
  '/': ['./L9-chat.html', 'text/html; charset=utf-8'],
  '/L9-chat.js': ['./L9-chat.js', 'text/javascript; charset=utf-8'],
  '/types.js': ['./types.js', 'text/javascript; charset=utf-8'],
};

const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url in STATIC) {
    const [file, type] = STATIC[req.url];
    try {
      const body = await readFile(new URL(file, import.meta.url));
      res.writeHead(200, { 'Content-Type': type });
      res.end(body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('找不到文件，请先编译 TS（见文件头命令）');
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/api/chat') {
    let raw = '';
    for await (const chunk of req) raw += chunk;

    let messages = [];
    try {
      const body = JSON.parse(raw || '{}');
      if (Array.isArray(body.messages)) messages = body.messages;
      else if (body.question) messages = [{ role: 'user', content: body.question }];
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('请求体不是合法 JSON');
      return;
    }
    if (!messages.length) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('缺少 messages');
      return;
    }

    const clean = messages.filter(isMessage); // 复用共享类型守卫，不信任客户端
    if (!clean.length) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('messages 全部非法');
      return;
    }

    try {
      const upstream = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model: 'deepseek-flash', messages: clean, stream: false }),
      });
      if (!upstream.ok) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(await upstream.text());
        return;
      }
      const data = await upstream.json();
      const answer = data.choices?.[0]?.message?.content ?? '';
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ answer }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`服务端调用失败：${err.message}`);
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(3000, () => console.log('已启动：http://localhost:3000'));
