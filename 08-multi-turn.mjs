// D2 · 多轮对话：用一个 messages 数组保留上下文，连续问 3 轮。
// 运行：node --env-file=.env 08-multi-turn.mjs
// 验收：第 2、3 轮能说出第 1 轮提过的名字和职业。

// 1) 从 .env 读 Key；没读到就立刻退出，不发注定失败的请求。
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey || apiKey.startsWith('sk-在这里')) {
  console.error('缺少 DEEPSEEK_API_KEY：确认 .env 存在且已填入真实 Key');
  process.exit(1);
}

// 2) 会话状态：所有历史消息都留在这里，每轮整体重发给模型。
const messages = [
  { role: 'system', content: '你是一位耐心的面试官助手，回答简短、准确。' },
];

// 3) 三个问题：第 1 轮给出信息，后两轮考它是否记得。
const turns = [
  '我叫小庆，是一名前端开发者。',
  '我叫什么名字？',
  '我的职业是什么？',
];

// 4) 依次发三轮请求，每轮把回答追加回 messages。
for (const [index, question] of turns.entries()) {
  messages.push({ role: 'user', content: question });

  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: 'deepseek-flash', messages, stream: false }),
  });

  if (!response.ok) {
    console.error(`第 ${index + 1} 轮失败 HTTP ${response.status}:`, await response.text());
    process.exit(1);
  }

  const data = await response.json();
  const answer = data.choices[0].message.content;
  messages.push({ role: 'assistant', content: answer });

  console.log(`\n[第 ${index + 1} 轮] 问：${question}`);
  console.log(`[回答] ${answer}`);
  console.log(`[用量] prompt_tokens=${data.usage.prompt_tokens}（历史越长，这里越大）`);
}

console.log('\n[结论] 若第 2、3 轮答出「小庆」和「前端开发者」，说明 messages 历史生效。');
