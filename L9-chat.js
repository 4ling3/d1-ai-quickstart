// L9 · 聊天页 v2（在 L6 类型化聊天页基础上升级三点）
// 升级 1：Markdown 渲染——只支持代码块 ``` 和粗体 **，全程 DOM API + textContent，绝不 innerHTML（防 XSS）
// 升级 2：代码块高亮——极简关键字着色，用 <span class> + textContent，不靠 innerHTML 拼字符串
// 升级 3：断网/错误提示——离线给明确提示不白屏；HTTP 错误与网络错误分开报
// 保留：Message[] 类型、request<ChatResponse>、isChatResponse 运行时校验、textContent 防 XSS
// 编译：npm run build（或 npx tsc L9-chat.ts types.ts --strict --target es2022 --module nodenext --moduleResolution nodenext）
import { isChatResponse, request } from './types.js';
function el(id) {
    const node = document.getElementById(id);
    if (!node)
        throw new Error(`找不到元素 #${id}`);
    return node;
}
const messagesBox = el('messages');
const input = el('input');
const sendBtn = el('sendBtn');
const statusBar = el('status');
let messages = [];
let busy = false;
// ===== Markdown 渲染（安全版）：手写极简解析器 =====
// 支持两种语法：**粗体** 和 ```代码块```。
// 安全铁律：所有文本都走 textContent，代码块内容用 document.createTextNode，
//           绝不把模型输出拼进 innerHTML——那样 <img onerror> 就会执行（XSS）。
// JS 关键字表（极简高亮用）。只着色这些词，其他原样输出。
const KEYWORDS = new Set([
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
    'await', 'async', 'new', 'class', 'import', 'from', 'export', 'try', 'catch',
]);
// 把一行代码按"关键字/非关键字"拆成多个节点，用 span 着色。
// 关键：matched 的文本用 createTextNode 写入 span，不拼 HTML 字符串。
function highlightLine(line) {
    const frag = document.createDocumentFragment();
    // \b 是单词边界，避免把 "constant" 里的 const 也着色。
    const parts = line.split(/(\b[A-Za-z_$][A-Za-z0-9_$]*\b)/);
    for (const part of parts) {
        if (!part)
            continue;
        const node = KEYWORDS.has(part) ? document.createElement('span') : document.createTextNode(part);
        if (node instanceof HTMLSpanElement) {
            node.className = 'kw'; // 颜色交给 CSS .kw
            node.textContent = part; // 安全：文本节点，不解析 HTML
        }
        frag.append(node);
    }
    return frag;
}
// 渲染一段普通文本里的 **粗体**：拆成文本节点 + <b>，全程 textContent。
function renderInline(text, container) {
    const parts = text.split(/(\*\*[^*]+\*\*)/);
    for (const part of parts) {
        if (!part)
            continue;
        if (part.startsWith('**') && part.endsWith('**')) {
            const b = document.createElement('b');
            b.textContent = part.slice(2, -2); // 去掉 ** 后当纯文本写入
            container.append(b);
        }
        else {
            container.append(document.createTextNode(part));
        }
    }
}
// 主渲染函数：按 ``` 切出代码块，其余走 renderInline。
function renderMarkdown(md, container) {
    // split 保留分隔符思路：用正则匹配 ```lang\n内容```，逐段处理。
    const codeBlock = /```[^\n]*\n([\s\S]*?)```/g;
    let last = 0;
    let m;
    while ((m = codeBlock.exec(md)) !== null) {
        // 代码块之前的普通文本
        if (m.index > last) {
            const p = document.createElement('div');
            renderInline(md.slice(last, m.index), p);
            container.append(p);
        }
        // 代码块：<pre><code> + 逐行高亮（每行都是文本节点/span，不是 HTML）
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        const lines = m[1].split('\n');
        lines.forEach((line, i) => {
            if (i > 0)
                code.append(document.createTextNode('\n'));
            code.append(highlightLine(line));
        });
        pre.append(code);
        container.append(pre);
        last = codeBlock.lastIndex;
    }
    // 末尾剩余文本
    if (last < md.length) {
        const p = document.createElement('div');
        renderInline(md.slice(last), p);
        container.append(p);
    }
}
// ===== 渲染消息列表 =====
function render() {
    messagesBox.textContent = ''; // 清空用 textContent = ''，安全
    for (const m of messages) {
        const div = document.createElement('div');
        div.className = 'msg ' + m.role;
        const label = document.createElement('b');
        label.className = 'role-label';
        label.textContent = m.role === 'user' ? '我' : 'AI';
        const body = document.createElement('div');
        body.className = 'body';
        renderMarkdown(m.content, body); // ★ 用安全 Markdown 渲染替代纯 textContent
        div.append(label, body);
        messagesBox.append(div);
    }
    messagesBox.scrollTop = messagesBox.scrollHeight;
}
// ===== 状态栏：断网/错误提示 =====
function setStatus(text, kind = 'ok') {
    statusBar.textContent = text;
    statusBar.className = kind === 'warn' ? 'warn' : '';
}
// 断网监听：离线时给明确提示，不白屏；恢复时提示已连接。
window.addEventListener('offline', () => setStatus('网络已断开，消息发送会失败，请检查连接', 'warn'));
window.addEventListener('online', () => setStatus('网络已恢复', 'ok'));
// ===== 发送：区分网络错误 / HTTP 错误 =====
async function send() {
    if (busy)
        return;
    const text = input.value.trim();
    if (!text)
        return;
    if (!navigator.onLine) { // 先自查：离线直接提示，不发请求
        setStatus('当前离线，无法发送', 'warn');
        return;
    }
    messages.push({ role: 'user', content: text });
    input.value = '';
    messages.push({ role: 'assistant', content: '思考中……' });
    render();
    busy = true;
    sendBtn.disabled = true;
    setStatus('请求中……');
    try {
        const data = await request('/api/chat', {
            messages: messages.slice(0, -1),
        });
        if (!isChatResponse(data))
            throw new Error('响应格式不对：缺少 answer 字段');
        messages[messages.length - 1].content = data.answer || '（空回答）';
        setStatus('就绪');
    }
    catch (err) {
        const e = err;
        // TypeError: Failed to fetch = 网络层断（DNS/断网/CORS），和 HTTP 4xx/5xx 分开报。
        const msg = e instanceof TypeError
            ? '网络请求失败：检查网络或后端是否启动'
            : e.message;
        messages[messages.length - 1].content = `出错：${msg}`;
        setStatus(msg, 'warn');
    }
    finally {
        busy = false;
        sendBtn.disabled = false;
        render();
    }
}
function clearChat() {
    messages = [];
    render();
    setStatus('就绪');
}
sendBtn.addEventListener('click', () => void send());
el('clearBtn').addEventListener('click', clearChat);
input.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter')
        void send();
});
render();
