// D4 第 6 步 · 坏 prompt 对照实验：从「好 prompt」出发，每条只改一个变量，看输出坏在哪。
// 运行：
//   node --env-file=.env 11-bad-prompts.mjs dry   → 零成本，打印 5 条 case 的改动点
//   node --env-file=.env 11-bad-prompts.mjs       → 实跑 5 次（约几分钱）
// 方法论：变量隔离。基准是 v3（角色+格式+示例+约束+拒答），每次只删/改一样，才能把坏输出归因到那一样。

import { writeFileSync } from 'node:fs';

const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey || apiKey.startsWith('sk-在这里')) {
  console.error('缺少 DEEPSEEK_API_KEY：确认 .env 存在且已填入真实 Key');
  process.exit(1);
}

const COMMON_PARAMS = { model: 'deepseek-flash', temperature: 1, max_tokens: 2000 };
const GOOD_QUESTION = '解释一下前端开发里的代理（dev proxy）是干什么的，为什么它能保护 API Key。';

const EXAMPLE = `
【示例】
问：登录页为什么不该把密钥写进前端代码？
答：结论——密钥只能留在服务端。要点一：浏览器代码用户按 F12 就能看到；要点二：打包工具会把前端变量写进产物；要点三：正确做法是页面只发业务参数，由同源后端带密钥请求。做法：Vite 开发期配 proxy，生产由网关转发。`;

const FORMAT = '请严格按这个格式：第一行给出一句话结论；接着用「要点一/要点二/要点三」列 3 点；最后给一个 Vue3 + Vite 项目里的具体做法。';
const CONSTRAINT = '【约束】不要编造具体数字或未提及的技术细节；全文不超过 400 字；不要重复示例里的句子。';
const BOUNDARY = '【拒答边界】如果问题超出前端范围，回答「这属于后端范畴，简要说明如下」后再继续，不要假装熟悉。';

// 基准 v3：全部要素都在。下面 5 条各只动一处。
const CASES = [
  {
    name: '坏1 · 删角色',
    changed: '删掉「你是资深前端工程师」，其余不变',
    system: `用中文回答下面的问题。\n${FORMAT}${EXAMPLE}\n${CONSTRAINT}\n${BOUNDARY}`,
    user: GOOD_QUESTION,
  },
  {
    name: '坏2 · 删格式指令',
    changed: '删掉「结论+三要点+做法」格式要求，保留示例/约束/边界',
    system: `你是资深前端工程师，用中文回答下面的问题。\n${EXAMPLE}\n${CONSTRAINT}\n${BOUNDARY}`,
    user: GOOD_QUESTION,
  },
  {
    name: '坏3 · 删约束',
    changed: '删掉「禁编造+≤400字+禁抄示例」，保留角色/格式/示例/边界',
    system: `你是资深前端工程师，用中文回答下面的问题。\n${FORMAT}${EXAMPLE}\n${BOUNDARY}`,
    user: GOOD_QUESTION,
  },
  {
    name: '坏4 · 模糊格式',
    changed: '把精确格式换成「说得清楚、分几点讲」，其余不变',
    system: `你是资深前端工程师，用中文回答下面的问题。\n请说得清楚一点，分几点讲。${EXAMPLE}\n${CONSTRAINT}\n${BOUNDARY}`,
    user: GOOD_QUESTION,
  },
  {
    name: '坏5 · 模糊问题',
    changed: 'system 保持 v3 不变，只把 user 问题改成「说说代理」',
    system: `你是资深前端工程师，用中文回答下面的问题。\n${FORMAT}${EXAMPLE}\n${CONSTRAINT}\n${BOUNDARY}`,
    user: '说说代理',
  },
];

if (process.argv[2] === 'dry') {
  console.log('[基准] v3 = 角色 + 格式 + 示例 + 约束 + 拒答边界\n');
  for (const c of CASES) console.log(`${c.name}：${c.changed}`);
  console.log('\nuser 问题：' + GOOD_QUESTION + '（坏5 除外）');
  process.exit(0);
}

function stats(answer) {
  const firstLine = answer.split('\n')[0] ?? '';
  return {
    字数: answer.length,
    开篇结论: /结论|一句话|简言之|核心是/.test(firstLine) ? '是' : '否',
    要点数: (answer.match(/要点[一二三1-3]/g) || []).length,
    分点数: (answer.match(/^\s*(?:\d+[.、)]|[-*])\s+\S/gm) || []).length,
    小标题数: (answer.match(/^#{2,4}\s+\S/gm) || []).length,
  };
}

async function ask(system, user) {
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      ...COMMON_PARAMS,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content ?? '';
  const usage = data.usage ?? {};
  const reasoningTokens = usage.completion_tokens_details?.reasoning_tokens ?? 0;
  return { answer, usage, reasoningTokens };
}

const results = [];
try {
  for (const c of CASES) {
    const t0 = performance.now();
    const { answer, usage, reasoningTokens } = await ask(c.system, c.user);
    const ms = Math.round(performance.now() - t0);
    const s = stats(answer);
    results.push({ ...c, answer, usage, reasoningTokens, ms, s });
    console.log(`\n[${c.name}] ${ms}ms | 输入${usage.prompt_tokens ?? '?'} + 输出${usage.completion_tokens ?? '?'} token`);
    console.log(`  字数${s.字数} | 开篇结论${s.开篇结论} | 要点${s.要点数} | 分点${s.分点数} | 小标题${s.小标题数}`);
    console.log('  ' + answer.split('\n')[0].slice(0, 80));
  }
} catch (err) {
  console.error('\n[中断]', err.message);
}

const lines = [];
lines.push('# 坏 prompt 对照实验记录（11-bad-prompts.mjs 自动生成）');
lines.push('');
lines.push(`- 日期：${new Date().toLocaleString('zh-CN')}`);
lines.push(`- 基准：v3（角色 + 格式 + 示例 + 约束 + 拒答边界），每条坏 prompt 只改一个变量`);
lines.push(`- 固定参数：${JSON.stringify(COMMON_PARAMS)}`);
lines.push('');
lines.push('## 一、统计对照');
lines.push('');
lines.push('| 版本 | 改了什么 | 字数 | 开篇结论 | 要点数 | 分点数 | 小标题数 | 输出token | 思考token |');
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const r of results) {
  lines.push(`| ${r.name} | ${r.changed} | ${r.s.字数} | ${r.s.开篇结论} | ${r.s.要点数} | ${r.s.分点数} | ${r.s.小标题数} | ${r.usage.completion_tokens ?? '-'} | ${r.reasoningTokens} |`);
}
lines.push('');
lines.push('## 二、坏输出原文');
lines.push('');
for (const r of results) {
  lines.push(`### ${r.name}`);
  lines.push('');
  lines.push(`> 改动：${r.changed}`);
  lines.push('');
  lines.push(r.answer);
  lines.push('');
  lines.push('> 我的归因：__________');
  lines.push('');
}
lines.push('## 三、我的结论');
lines.push('');
lines.push('> 待填：哪一条坏得最明显？哪一条改了几乎没影响？这说明哪个 prompt 要素是关键的？');

writeFileSync('bad-prompts-result.md', lines.join('\n') + '\n', 'utf8');
console.log(`\n[完成] ${results.length} 条结果已写入 bad-prompts-result.md`);
