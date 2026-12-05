// D1 · 小工具：把一个地址拆成协议 / 域名 / 端口 / 路径
// 运行：node 06-parse-url.mjs https://api.deepseek.com/chat/completions
// 不传参数时用默认示例。请传完整地址：
// Git Bash 会把以 / 开头的参数改写成 Windows 路径，所以不要传 /api/chat 这种相对路径。

// 1) 取命令行参数；没传就用默认示例。
const input = process.argv[2] ?? 'http://localhost:3000/api/chat?x=1#top';

// 2) new URL 按浏览器标准解析，比自己写正则可靠得多。它要求传完整地址。
let u;
try {
  u = new URL(input);
} catch {
  console.error('请给完整地址，例如 http://localhost:3000/api/chat');
  process.exit(1);
}

// 4) protocol 自带冒号；hostname 不含端口，host 含端口。
//    没写端口时 port 是空字符串，同源判断按默认端口算（http=80，https=443）。
const defaultPort = u.protocol === 'https:' ? '443' : '80';
const info = {
  协议: u.protocol,
  域名: u.hostname,
  端口: u.port || `${defaultPort}（默认，地址里没写）`,
  主机含端口: u.host,
  源: u.origin,
  路径: u.pathname,
  查询: u.search,
  片段: u.hash,
  同源三要素: `${u.protocol}//${u.host}`,
};

console.log(`输入：${input}`);
for (const [key, value] of Object.entries(info)) {
  console.log(`${key}：${value}`);
}
