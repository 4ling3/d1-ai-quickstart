// L6 · 类型化聊天页后端：在 L5 基础上升级两点
// 升级 1：GET / 返回 L6-chat.html；并能提供它 import 的 L6-chat.js / types.js 编译产物
// 升级 2：/api/chat 的 messages 清洗直接复用 types.js 里的 isMessage——前后端共用同一份契约
// 前置：先编译 TS 生成 JS（见下方编译命令），否则浏览器拿不到 .js
//   npx tsc L6-chat.ts types.ts --strict --target es2022 --module nodenext --moduleResolution nodenext
// 运行：node --env-file=.env L6-chat-server.mjs，浏览器打开 http://localhost:3000
// 核心原则不变：API Key 只在服务端，浏览器永远看不到。

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { isMessage } from './types.js'; // ★ 共享类型契约：和前端 import 的是同一个函数

const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey) {
  console.error('缺少 DEEPSEEK_API_KEY：请先配置 .env');
  process.exit(1);
}

// 静态文件白名单：只允许这三个，避免 ../ 路径穿越读到别的文件（面试安全点）。
const STATIC = {
  '/': ['./L6-chat.html', 'text/html; charset=utf-8'],
  '/L6-chat.js': ['./L6-chat.js', 'text/javascript; charset=utf-8'],
  '/types.js': ['./types.js', 'text/javascript; charset=utf-8'],
};

const server = createServer(async (req, res) => {
  // 1) 静态资源：首页 + 前端需要的两个编译产物。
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

  // 2) 聊天接口 POST /api/chat。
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

    // 3) ★ 复用共享的 isMessage（类型守卫），替代 L5 里手写的 filter。
    //    JS 运行时类型守卫照常工作；TS 端还能顺带把类型收窄成 Message[]。
    const clean = messages.filter(isMessage);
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
      // 响应形状要和前端 ChatResponse 对齐：{ answer: string }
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
