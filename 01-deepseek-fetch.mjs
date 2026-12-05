// D1 · 例 1：零依赖版，用 Node 内置 fetch 直接调 DeepSeek 对话接口
// 运行：node --env-file=.env 01-deepseek-fetch.mjs
// 目标：能出回答，并且每一行都能讲清楚为什么

// 1) 从环境变量读 Key。绝不写死在源码里，更不要提交到仓库。
const apiKey = process.env.DEEPSEEK_API_KEY;

// 2) 先自检：没有 Key 就给出明确提示，而不是发一个注定 401 的请求。
if (!apiKey) {
  console.error('缺少 DEEPSEEK_API_KEY：把 .env.example 复制成 .env 并填入你的 Key');
  process.exit(1);
}

// 3) 接口地址。DeepSeek 兼容 OpenAI 格式，但域名是它自己的。
const url = 'https://api.deepseek.com/chat/completions';

// 4) messages 是「带角色的上下文数组」。system 定人设，user 是本轮提问。
//    模型本身无状态：每次请求都要把完整上下文重新传一遍。
const messages = [
  { role: 'system', content: '你是一位前端工程师，回答简洁并尽量给出代码示例。' },
  { role: 'user', content: '用一句话解释什么是 API Key，不要超过 30 个字。' },
];

// 5) 请求体。model 决定调用哪个模型；thinking / reasoning_effort 控制思考行为；
//    stream: false 表示等整段回答生成完再一次性返回（D1 先跑通，流式留给 D2）。
const body = {
  model: 'deepseek-flash',
  messages,
  thinking: { type: 'enabled' },
  reasoning_effort: 'high',
  stream: false,
};

// 6) 发起 HTTPS POST。两个 header 缺一不可：
//    Content-Type 告诉服务端「我发的是 JSON」，Authorization 用 Bearer 携带 Key。
const response = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  },
  body: JSON.stringify(body),
});

// 7) HTTP 状态码不等于业务成功：非 2xx 先把响应体打出来，401/402/404 一眼可辨。
if (!response.ok) {
  const detail = await response.text();
  console.error(`请求失败 HTTP ${response.status}: ${detail}`);
  process.exit(1);
}

// 8) 解析 JSON。choices[0].message 是模型回复，usage 记录 token 消耗。
const data = await response.json();
const message = data.choices?.[0]?.message ?? {};

// 9) 较新的模型会分开返回 reasoning_content（思考过程）和 content（最终回答）。
if (message.reasoning_content) {
  console.log('[思考过程]\n' + message.reasoning_content);
}
console.log('[回答]\n' + (message.content || '（空回复）'));

// 10) 把用量打出来，建立「每次调用都有成本」的直觉。
console.log('[用量]', JSON.stringify(data.usage ?? {}));
