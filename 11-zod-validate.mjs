// L8 · JS 版 zod 结构化输出（和 L6 Python 手写 validate 对照）
// 运行：npm run zod   （或 node 11-zod-validate.mjs）
// 前置：npm install zod（已装 4.6.7）
// 核心：schema 一份定义两处用——safeParse 运行时拦 + z.infer 编译期提示（后者在 TS 里）
// 场景：检验记录抽取，锚定你真实项目的「双源识图归一」——两家服务返回结构不一，
//       归一后每条记录必须满足同一 schema，缺字段/类型错要被拦下。

import { z } from 'zod';

// ===== 1) 声明 schema：归一后一条检验记录该长什么样 =====
// z.enum 约束结论只能是这三个值；z.number().min().max() 约束数值范围。
// 这几行对应 Python 版的 REPORT_SCHEMA = {...} 字典。
const ReportSchema = z.object({
  device: z.string().min(1, '设备编号不能为空'),
  item: z.string().min(1, '检验项不能为空'),
  temp: z.number().min(0, '温度不能小于 0').max(300, '温度不能超过 300'),
  result: z.enum(['合格', '不合格', '待复检']),
});

// ===== 2) 三种情况演示 =====

function section(title) {
  console.log(`\n===== ${title} =====`);
}

// 情况①：正常数据 → safeParse 返回 { success: true, data }
section('① 正常数据：应通过');
const good = { device: 'TS7001', item: '壁厚测量', temp: 78, result: '合格' };
const r1 = ReportSchema.safeParse(good);
console.log('success:', r1.success);
if (r1.success) console.log('data:', JSON.stringify(r1.data));

// 情况②：坏数据 → safeParse 返回 { success: false, error }
// v4 用 error.issues（不是 v3 的 error.errors），每项有 path / message。
// 对应 Python 版 validate 收集 errors 列表。
section('② 坏数据：应被拦，逐字段报出 path + message');
const bad = { device: 'TS7001', item: '壁厚测量', temp: 999, result: '未知' };
const r2 = ReportSchema.safeParse(bad);
console.log('success:', r2.success);
if (!r2.success) {
  for (const issue of r2.error.issues) {
    console.log(`  字段 [${issue.path.join('.')}] → ${issue.message}`);
  }
}

// 情况③：失败重试——把错误喂回去，让"模型"第二次给对。
// 对应 Python 版 ask_structured 的重试骨架（解析→校验→喂回错误→重试）。
section('③ 失败重试：第一次坏、喂回错误后第二次好');

// 假装的"模型"：第一次返回坏结构，之后只要提示里带"温度"就修正。
function fakeModel(hint) {
  if (hint.includes('温度')) {
    return { device: 'TS7001', item: '壁厚测量', temp: 120, result: '合格' };
  }
  return { device: 'TS7001', item: '壁厚测量', temp: 999, result: '未知' };
}

async function askStructured(maxRetry = 2) {
  let hint = '';
  for (let i = 0; i < maxRetry; i++) {
    const raw = fakeModel(hint);
    const parsed = ReportSchema.safeParse(raw);
    if (parsed.success) {
      console.log(`  第 ${i + 1} 次：校验通过 →`, JSON.stringify(parsed.data));
      return parsed.data;
    }
    // 把错误转成文字喂回去——这就是 Output Parser 的" retry with error feedback"。
    hint = parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ');
    console.log(`  第 ${i + 1} 次：失败 → 喂回提示「${hint}」`);
  }
  throw new Error(`重试 ${maxRetry} 次仍失败`);
}

await askStructured();

// ===== 3) 动手区：改这里，亲手体会"改约束→看拦截" =====
// 把 max(300) 改成 max(100)，再把上面 bad.temp 改成 150，重跑看报错字段。
// 你改完记得在 L8-手写与背诵总结.md 的自测表打勾。

section('动手提示');
console.log('把 schema 的 max(300) 改成 max(100)，bad.temp 改成 150，重跑看 issues.path 指向 temp。');
