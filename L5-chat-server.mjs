// L5 · 聊天页 v0.1 的后端：在 04-proxy-server.mjs 基础上只升级两点
// 升级 1：GET / 返回 L5-chat.html（聊天页，不是原来那个单轮问答页）
// 升级 2：/api/chat 接受 messages 数组（多轮历史），不再只接受单条 question
// 运行：node --env-file=.env L5-chat-server.mjs，浏览器打开 http://localhost:3000
// 核心原则不变：API Key 只在服务端，浏览器永远看不到。

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

// 1) 启动时读一次 Key；缺 Key 直接退出，避免每个请求都失败。
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey) {
  console.error('缺少 DEEPSEEK_API_KEY：请先配置 .env');
  process.exit(1);
}

// 2) 页面文件路径用 URL 定位，不受当前工作目录影响。
const pageUrl = new URL('./L5-chat.html', import.meta.url);

const server = createServer(async (req, res) => {
  // 3) 首页：返回聊天页 HTML。
  if (req.method === 'GET' && req.url === '/') {
    const html = await readFile(pageUrl, 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  // 4) 聊天接口：POST /api/chat。
  if (req.method === 'POST' && req.url === '/api/chat') {
    // 5) Node 的 req 是流，手动拼成完整字符串。
    let raw = '';
    for await (const chunk of req) raw += chunk;

    // 6) 解析请求体。新版收 messages 数组；兼容老版单条 question。
    let messages = [];
    try {
      const body = JSON.parse(raw || '{}');
      if (Array.isArray(body.messages)) {
        messages = body.messages;
      } else if (body.question) {
        messages = [{ role: 'user', content: body.question }];
      }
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

    // 7) 清洗：只保留合法字段，防止前端传来的奇怪内容把请求带偏。
    //    这一步是"不信任客户端"的最小示范，面试常问。
    const clean = messages
      .filter((m) => m && typeof m.content === 'string' && ['user', 'assistant', 'system'].includes(m.role))
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      // 8) 服务端带 Key 请求模型，把整个历史 messages 透传——这就是"多轮"的关键。
      const upstream = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'deepseek-flash',
          messages: clean,
          stream: false,
        }),
      });

      // 9) 上游非 2xx：原文回传，方便排查余额/鉴权问题（402 就是余额不足）。
      if (!upstream.ok) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(await upstream.text());
        return;
      }

      // 10) 只回传需要的字段，不把上游完整响应暴露给浏览器。
      const data = await upstream.json();
      const answer = data.choices?.[0]?.message?.content ?? '';
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ answer }));
    } catch (err) {
      // 11) 网络异常也要回响应，否则页面一直转圈。
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`服务端调用失败：${err.message}`);
    }
    return;
  }

  // 12) 其他路径 404。
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(3000, () => console.log('已启动：http://localhost:3000'));
