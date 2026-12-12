// L6 · TS 类型演示：故意写一个非法 role，看编译拦不拦
// 跑：npx tsc --noEmit --strict --target es2022 --module nodenext --moduleResolution nodenext L6-types-demo.ts
// 验收：第一次跑应报 "'tool' is not assignable to type 'Role'"；改成 'assistant' 后零错误。

import type { Message, Role } from './types.js';
import { isMessage, request } from './types.js';

// 1) 合法消息
const good: Message = { role: 'user', content: '你好' };
console.log('合法消息:', good);

// 2) ★ 故意写错的 role：第一次跑要报错，改对后再跑（这是今天的"动手改一处"）
const badRole: Role = 'assistant'; // ← 改成 'tool' 观察编译报错，再改回来

// 3) 运行时校验：编译期的类型拦不住"来自网络的不明数据"，得靠这个
const fromNetwork: unknown = JSON.parse('{"role":"hacker","content":"hi"}');
console.log('网络数据是否合法消息:', isMessage(fromNetwork)); // 应为 false

// 4) 泛型用法：调用时指定返回类型，之后 res.answer 有类型提示
interface ChatResponse {
  answer: string;
}
async function demo() {
  // 这里只演示类型，不真的发请求（避免没起服务时报错）
  const shape: ChatResponse = { answer: '示例' };
  // const res = await request<ChatResponse>('/api/chat', { messages: [good] });
  console.log('泛型返回形状:', shape.answer);
}
demo();

console.log('badRole =', badRole);
