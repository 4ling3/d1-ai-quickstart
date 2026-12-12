// L6 · TS 类型定义：消息结构 + Role 联合类型 + 泛型请求函数
// 逐行注释，先看懂再默写（默写见 L6-手写与背诵总结.md）

// 1) 联合类型：role 只能是这三个值之一，传别的编译就报错。
//    对应 Python 里可以用 Literal['system','user','assistant'] 表达（今天不展开）。
export type Role = 'system' | 'user' | 'assistant';

// 2) interface：给消息对象定形状。没有它，m.content 可能是 any，编辑器不提示也不拦。
export interface Message {
  role: Role;
  content: string;
}

// 3) 运行时校验：TS 类型编译后消失，运行时不做检查。
//    服务端不能信前端传来的 role，所以要手写一道运行时校验（面试高频：不信任客户端）。
export function isMessage(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    (m.role === 'system' || m.role === 'user' || m.role === 'assistant') &&
    typeof m.content === 'string'
  );
}

// 4) 泛型 request<T>：T 是"类型参数"，调用时决定返回类型。
//    为什么不用 any：any 会让返回值彻底失去类型提示；泛型保留"调用方指定的形状"。
//    body 用 unknown 而不是 any：unknown 必须先校验才能用，更安全。
export async function request<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // 这里用 as T 是"我声明返回 T"，真正的运行时校验要配合 zod/手写校验（见 Python 脚本）。
  return (await res.json()) as T;
}

// ===== 下面是 L6 改造聊天页新增：前后端共享的类型契约 =====

// 5) 服务端 /api/chat 的响应形状。前端 request<ChatResponse> 拿到它就有类型提示。
export interface ChatResponse {
  answer: string;
}

// 6) 响应的运行时校验：前端拿到不可信的响应也要验一下（对应 Python 的 validate）。
//    as T 只是断言，运行时不做检查——这道函数才是真拦。
export function isChatResponse(value: unknown): value is ChatResponse {
  if (typeof value !== 'object' || value === null) return false;
  return typeof (value as Record<string, unknown>).answer === 'string';
}
