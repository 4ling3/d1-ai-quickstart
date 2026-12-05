// D1 · 例 3：OpenAI 官方 quickstart 写法（Responses API）
// 安装：npm install openai
// 运行：node --env-file=.env 03-openai-official.mjs
// 注意：官方模型名会更新，以 platform.openai.com/docs/quickstart 当前页面为准。

import OpenAI from 'openai';

// 1) OpenAI SDK 默认自动读取环境变量 OPENAI_API_KEY，所以这里不用显式传入。
const client = new OpenAI();

// 2) 官方文档现在推荐 Responses API：用 input 传单行输入，不再手写 messages 数组。
const response = await client.responses.create({
  model: 'gpt-6.2-astra',
  input: 'Write a one-sentence bedtime story about a unicorn.',
});

// 3) output_text 是 SDK 聚合好的最终文本，不用再从 choices 里逐层取。
console.log(response.output_text);
console.log(response);
