// L6 · 类型化聊天页（L5 的升级版）
// 升级点：messages 从裸数组变成 Message[]；裸 fetch 变成 request<ChatResponse>；
//        响应多一道 isChatResponse 运行时校验。XSS 防护（textContent）保持不变。
// 编译：npx tsc L6-chat.ts types.ts --strict --target es2022 --module nodenext --moduleResolution nodenext
// 运行：浏览器打开改成引用本文件编译产物的 L6-chat.html（需经后端同源提供）

// nodenext 规则：import 本地模块要写 .js 后缀（TS 源码是 .ts，编译后才是 .js）
import { isChatResponse, request } from './types.js';
import type { ChatResponse, Message } from './types.js';

// 1) 拿 DOM 元素的小工具：strict 下 getElementById 返回 T | null，先断言非空再收窄。
//    <T extends HTMLElement> 让调用处能指定具体类型（如 HTMLTextAreaElement）。
function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`找不到元素 #${id}`);
  return node as T;
}

const messagesBox = el('messages');
const input = el<HTMLTextAreaElement>('input');
const sendBtn = el<HTMLButtonElement>('sendBtn');

// 2) 类型化的消息数组：push 错形状（比如 role:'tool'）编译就报错。
//    这就是 L5 裸 JS 版拿不到的保护。
let messages: Message[] = [];
let busy = false;

// 3) 渲染：用 textContent 写文本，防 XSS（模型输出里的 HTML 不被当代码执行）。
function render(): void {
  messagesBox.textContent = '';
  for (const m of messages) {
    const div = document.createElement('div');
    div.className = 'msg ' + m.role;
    const label = document.createElement('b');
    label.textContent = m.role === 'user' ? '我' : 'AI';
    const body = document.createElement('span');
    body.textContent = m.content; // 安全：纯文本，不解析 HTML
    div.append(label, body);
    messagesBox.append(div);
  }
  messagesBox.scrollTop = messagesBox.scrollHeight;
}

// 4) 发送：request<ChatResponse> 替掉裸 fetch，拿到的是带类型的 data.answer。
async function send(): Promise<void> {
  if (busy) return;
  const text = input.value.trim();
  if (!text) return;

  messages.push({ role: 'user', content: text });
  input.value = '';
  messages.push({ role: 'assistant', content: '思考中……' });
  render();

  busy = true;
  sendBtn.disabled = true;
  try {
    // 泛型指定返回形状；body 是完整历史（去掉"思考中"占位）。
    const data: ChatResponse = await request<ChatResponse>('/api/chat', {
      messages: messages.slice(0, -1),
    });
    // as T 只是断言，运行时不可信——用 isChatResponse 真拦一道。
    if (!isChatResponse(data)) throw new Error('响应格式不对：缺少 answer 字段');
    messages[messages.length - 1].content = data.answer || '（空回答）';
  } catch (err) {
    messages[messages.length - 1].content = '出错：' + (err as Error).message;
  } finally {
    busy = false;
    sendBtn.disabled = false;
    render();
  }
}

// 5) 清空：后端无状态，只清前端数组。
function clearChat(): void {
  messages = [];
  render();
}

// 6) 事件绑定放 TS 里做：module 作用域的函数不挂 window，HTML 里的 onclick 会失效。
sendBtn.addEventListener('click', () => void send());
el<HTMLButtonElement>('clearBtn').addEventListener('click', clearChat);
input.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') void send();
});

render();
