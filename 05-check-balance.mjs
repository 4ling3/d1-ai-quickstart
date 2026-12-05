// D1 · 小工具：查 DeepSeek 账户余额（零依赖）
// 运行：node --env-file=.env 05-check-balance.mjs
// 用途：报 402 以后，确认充值是否到账、账户现在能不能调用。

// 1) 同样从 .env 读 Key，不硬编码。
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey) {
  console.error('缺少 DEEPSEEK_API_KEY：请先配置 .env');
  process.exit(1);
}

// 2) 官方余额接口是 GET，不需要请求体，也不需要 Content-Type。
const response = await fetch('https://api.deepseek.com/user/balance', {
  headers: { Authorization: `Bearer ${apiKey}` },
});

// 3) 非 2xx 直接打印原因（比如 401 说明 Key 有问题）。
if (!response.ok) {
  console.error(`查询失败 HTTP ${response.status}: ${await response.text()}`);
  process.exit(1);
}

// 4) is_available 为 false 就是余额不足；balance_infos 里分赠金和充值余额。
const data = await response.json();
console.log('能否调用 API：', data.is_available ? '是' : '否（余额不足）');
for (const info of data.balance_infos ?? []) {
  console.log(
    `${info.currency} 总余额 ${info.total_balance}，` +
      `赠金 ${info.granted_balance}，充值 ${info.topped_up_balance}`
  );
}
