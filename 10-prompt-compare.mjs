// D4 · Prompt 三版对比：固定 user 输入和模型参数，只改 system，用变量隔离法归因。
// 运行：
//   node --env-file=.env 10-prompt-compare.mjs dry       → 不花 token，只打印三版 system 和差异
//   node --env-file=.env 10-prompt-compare.mjs once      → 每版 1 次（共 3 次调用，省钱先试跑）
//   node --env-file=.env 10-prompt-compare.mjs            → 每版 3 次（共 9 次调用，正式实验）
//   node --env-file=.env 10-prompt-compare.mjs noexample → 把 v3 的示例删掉再跑，验证 few-shot 作用
// 验收：能指着 diff 说清「v2 比 v1 多了什么、结果差在哪、v3 为什么更稳」。
//
// 【JS 类比】prompt 就是函数契约：
//   v1 = 参数全是 any，调用方随便传；
//   v2 = 补上 TS 类型 + JSDoc 示例，调用方知道该给什么；
//   v3 = 再加运行时校验和错误边界，输入输出都兜住。

import { writeFileSync, existsSync, readFileSync } from 'node:fs';

// 1) 读 Key 并自检，不发注定失败的请求。
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey || apiKey.startsWith('sk-在这里')) {
  console.error('缺少 DEEPSEEK_API_KEY：确认 .env 存在且已填入真实 Key');
  process.exit(1);
}

// 2) 模式：dry 不花钱；once 每版 1 次；默认每版 3 次；noexample 删掉 v3 示例。
const mode = process.argv[2] || 'full';
const times = mode === 'once' ? 1 : 3;
const skipExample = mode === 'noexample';
const dry = mode === 'dry';

// 3) 固定变量：同一个 user 问题 + 同一组模型参数。
//    【关键】变量隔离才能归因——三版之间只有 system 不同，别的都不能动。
const USER_QUESTION = '解释一下前端开发里的代理（dev proxy）是干什么的，为什么它能保护 API Key。';
// 注意：deepseek-flash 是思考模型，reasoning 也吃 max_tokens。
// 经验值：800 会被思考吃光导致正文为空；这里给 2000 留余地。
// 【真实踩坑】第一次跑用 800 时 v2 正文为空、输出 token 却是满的 800——
// 这就是思考 token 耗尽预算，不是 prompt 写错了。面试能讲这个故事。
const COMMON_PARAMS = { model: 'deepseek-flash', temperature: 1, max_tokens: 2000 };
const ENDPOINT = 'https://api.deepseek.com/chat/completions';

// 4) 三版 system。逐版加东西，方便你指着 diff 讲变化。
const exampleBlock = `
【示例】
问：登录页为什么不该把密钥写进前端代码？
答：结论——密钥只能留在服务端。要点一：浏览器代码用户按 F12 就能看到；要点二：打包工具会把前端变量写进产物；要点三：正确做法是页面只发业务参数，由同源后端带密钥请求。做法：Vite 开发期配 proxy，生产由网关转发。`;

const systems = {
  // v1 裸指令：只说「回答问题」，没有角色、格式、示例、边界。
  v1: '回答下面的问题。',

  // v2 加角色 + 格式 + 示例（few-shot）：告诉它「你是谁、怎么答、长什么样」。
  v2: `你是资深前端工程师，用中文回答下面的问题。
请严格按这个格式：第一行给出一句话结论；接着用「要点一/要点二/要点三」列 3 点；最后给一个 Vue3 + Vite 项目里的具体做法。
${exampleBlock}`,

  // v3 在 v2 基础上再加约束和拒答边界：不许编数字、有长度上限、超范围要说明。
  v3: `你是资深前端工程师，用中文回答下面的问题。
请严格按这个格式：第一行给出一句话结论；接着用「要点一/要点二/要点三」列 3 点；最后给一个 Vue3 + Vite 项目里的具体做法。
${skipExample ? '' : exampleBlock}
【约束】不要编造具体数字或未提及的技术细节；全文不超过 400 字；不要重复示例里的句子。
【拒答边界】如果问题超出前端范围，回答「这属于后端范畴，简要说明如下」后再继续，不要假装熟悉。`,
};

// 5) dry 模式：零成本看三版差异，先弄清楚「改了什么」再花钱跑。
if (dry) {
  console.log('[固定 user 输入]\n' + USER_QUESTION);
  console.log('[固定模型参数]\n' + JSON.stringify(COMMON_PARAMS));
  for (const [name, system] of Object.entries(systems)) {
    console.log(`\n===== ${name} 的 system（${system.length} 字）=====\n${system}`);
  }
  console.log('\n[差异] v1→v2 加了：角色、输出格式、1 个 few-shot 示例');
  console.log('[差异] v2→v3 加了：禁编造、长度上限、禁抄示例、拒答边界');
  console.log('\n看完改 system 再跑 once：node --env-file=.env 10-prompt-compare.mjs once');
  process.exit(0);
}

// 6) 单轮调用：返回正文和 token 用量，错误统一在这里处理。
async function ask(system) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      ...COMMON_PARAMS,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: USER_QUESTION },
      ],
      stream: false,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    const hint = response.status === 402
      ? '（HTTP 402 = 余额不足；Key、格式、网络都是对的，去充值后重跑）'
      : response.status === 429
        ? '（HTTP 429 = 请求太快，歇一会儿再跑）'
        : '';
    throw new Error(`HTTP ${response.status} ${hint}: ${text}`);
  }

  const data = await response.json();
  const msg = data.choices?.[0]?.message ?? {};
  return {
    answer: msg.content ?? '',
    // 思考模型的 reasoning_content 也要留着：正文为空时靠它判断是不是 token 被吃光。
    reasoning: msg.reasoning_content ?? '',
    usage: data.usage ?? {},
  };
}

// 7) 跑实验：每版跑 times 次，记录正文、耗时、token。
const results = [];
console.log(`[开始] 模式=${mode}，每版 ${times} 次，共 ${times * 3} 次调用\n`);

try {
  for (const [name, system] of Object.entries(systems)) {
    for (let i = 1; i <= times; i++) {
      const t0 = performance.now();
      const { answer, reasoning, usage } = await ask(system);
      const ms = Math.round(performance.now() - t0);
      const reasoningTokens = usage.completion_tokens_details?.reasoning_tokens ?? 0;
      results.push({ version: name, run: i, answer, reasoning, usage, ms, reasoningTokens });
      console.log(`[${name} 第 ${i}/${times} 次] ${ms}ms | 输入${usage.prompt_tokens ?? '?'} + 输出${usage.completion_tokens ?? '?'} token（其中思考${reasoningTokens}）`);
      // 正文为空是必须看见的异常：提示是不是思考吃光了预算。
      if (!answer.trim()) {
        console.log('  ⚠ 正文为空！检查 finish_reason 和 reasoning_tokens——多半是 max_tokens 被思考耗尽。');
      } else {
        console.log('  ' + answer.split('\n')[0].slice(0, 90));
      }
    }
  }
} catch (err) {
  console.error('\n[中断]', err.message);
  console.error('已完成的调用会照常写进对比文档，可以直接看部分结果。');
}

// 8) 自动统计：给主观判断打个底——结构是否稳定、有没有跑题、有没有重复示例。
function stats(answer) {
  const firstLine = answer.split('\n')[0] ?? '';
  return {
    字数: answer.length,
    // 只看开头第一行：v1 末尾常有「总结」，全文搜「结论」会误判它也有首句结论。
    开篇结论: /结论|一句话|简言之|核心是/.test(firstLine) ? '是' : '否',
    要点数: (answer.match(/要点[一二三1-3]/g) || []).length,
    分点数: (answer.match(/^\s*(?:\d+[.、)]|[-*])\s+\S/gm) || []).length,
    小标题数: (answer.match(/^#{2,4}\s+\S/gm) || []).length,
    提到Key: /Key|密钥/.test(answer) ? '是' : '否',
    提到代理: /代理|proxy|同源/i.test(answer) ? '是' : '否',
  };
}

const lines = [];
lines.push('# Prompt 三版实验记录（由 10-prompt-compare.mjs 自动生成）');
lines.push('');
lines.push(`- 日期：${new Date().toLocaleString('zh-CN')}`);
lines.push(`- 模式：${mode}（每版 ${times} 次）`);
lines.push(`- 固定输入：${USER_QUESTION}`);
lines.push(`- 固定参数：${JSON.stringify(COMMON_PARAMS)}`);
lines.push('- 唯一变量：system prompt（v1 裸指令 → v2 角色+格式+示例 → v3 再加约束+拒答）');
lines.push('');
lines.push('## 一、自动统计（可复核的客观项）');
lines.push('');
lines.push('| 版本 | 第几次 | 字数 | 开篇结论 | 要点数 | 分点数 | 小标题数 | 提到 Key | 提到代理/同源 | 耗时ms | 输入token | 输出token | 思考token |');
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const r of results) {
  const s = stats(r.answer);
  lines.push(`| ${r.version} | ${r.run} | ${s.字数} | ${s.开篇结论} | ${s.要点数} | ${s.分点数} | ${s.小标题数} | ${s.提到Key} | ${s.提到代理} | ${r.ms} | ${r.usage.prompt_tokens ?? '-'} | ${r.usage.completion_tokens ?? '-'} | ${r.reasoningTokens} |`);
}
lines.push('');
lines.push('> **空正文排查口诀**：字数=0 且输出 token 打满 → 思考吃光预算，调大 `max_tokens`，别改 prompt。');
lines.push('');
lines.push('## 二、三版回答原文（手动填最后一列）');
lines.push('');
lines.push('> 把「结构稳定性」「是否跑题」的判断写在每段回答下面，别只贴结果。');
lines.push('');
for (const r of results) {
  lines.push(`### ${r.version} · 第 ${r.run} 次`);
  lines.push('');
  lines.push(r.answer);
  lines.push('');
  lines.push('> 我的判断：结构稳定性＝______；是否跑题＝______；首字质量＝______');
  lines.push('');
}
lines.push('## 三、手动归因表（今天的核心产出）');
lines.push('');
lines.push('| 对比 | v1 加了什么变成 v2 | 结果差在哪 | v2 加了什么变成 v3 | 结果差在哪 |');
lines.push('| --- | --- | --- | --- | --- |');
lines.push('| 我的回答（用下面命令看 diff） | 角色+格式+示例 | ______ | 禁编造+长度+拒答边界 | ______ |');
lines.push('');
lines.push('看差异命令：');
lines.push('```bash');
lines.push('node --env-file=.env 10-prompt-compare.mjs dry');
lines.push('```');

const outPath = 'prompt-compare-result.md';

// 重跑只刷新机器生成的结果，人工填的内容原样保留，避免白填。
let savedJudgements = [];
let savedManual = '';
if (existsSync(outPath)) {
  const old = readFileSync(outPath, 'utf8');
  savedJudgements = [...old.matchAll(/^> 我的判断：.*$/gm)].map(m => m[0]);
  const at = old.indexOf('## 三、手动归因表');
  if (at !== -1) savedManual = old.slice(at).trimEnd();
}

// 条数一致才回填判断行；条数变了就不猜对应关系，避免张冠李戴。
if (savedJudgements.length === results.length && savedJudgements.length > 0) {
  let j = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('> 我的判断：')) lines[i] = savedJudgements[j++];
  }
} else if (savedJudgements.some(s => !s.includes('______'))) {
  console.log('[注意] 结果条数变化，上次的「我的判断」未回填，请手动补一下。');
}

// 手动归因区（含 5 条坏 prompt 对照）整段保留。
if (savedManual) {
  const at = lines.findIndex(l => l.startsWith('## 三、手动归因表'));
  if (at !== -1) {
    lines.length = at;
    lines.push(savedManual);
  }
}

writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');
console.log(`\n[完成] 共 ${results.length} 条结果已写入 ${outPath}`);
console.log('[保留] 手写的判断行与归因表已自动保留，可放心反复重跑。');
console.log('[下一步] 打开该文件填「手动归因表」，再写 5 条坏 prompt → 坏输出对照。');
