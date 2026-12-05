// D1 · 例 2：按 DeepSeek 官方文档，用 OpenAI SDK 调 DeepSeek
// 安装：npm install openai
// 运行：node --env-file=.env 02-openai-sdk-deepseek.mjs
// 说明：DeepSeek 兼容 OpenAI 接口，所以只换 baseURL 和模型名，业务代码几乎不变。

import OpenAI from 'openai';

// 1) 创建客户端。baseURL 指向 DeepSeek；apiKey 从环境变量读，不落盘到代码。
const client = new OpenAI({
  baseURL: 'https://api.deepseek.com',
  apiKey: process.env.DEEPSEEK_API_KEY,
});

// 2) 调用 chat.completions.create，参数结构与例 1 的 fetch 请求体一一对应。
const completion = await client.chat.completions.create({
  model: 'deepseek-flash',
  messages: [
    { role: 'system', content: 'You are a helpful assistant.' },
    { role: 'user', content: '用一句话解释什么是 SDK。' },
  ],
  thinking: { type: 'enabled' },
  reasoning_effort: 'high',
  stream: false,
});

// 3) SDK 帮你做了 HTTP 请求、JSON 解析和错误封装，只需按结构取字段。
console.log(completion);
console.log(completion.choices[0].message.content);
console.log('[用量]', JSON.stringify(completion.usage ?? {}));
