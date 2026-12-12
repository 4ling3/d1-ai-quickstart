# -*- coding: utf-8 -*-
"""
L6 · Python 类型注解 + 结构化输出（Output Parser）+ schema 校验 + 失败重试
这是 Q20「输出解析器」的实操，也是后面 Agent 工具调用的地基。

跑法：
    python L6-structured-output.py --dry   # 离线模式：用假文本测解析/校验，不花钱（推荐先跑这个）
    python L6-structured-output.py         # 真实调用 DeepSeek（要 .env 里有 Key、要联网）

三档：
    【理解】看每个函数对应 JS 的什么；【动手】跑 dry + 亲手加一条校验规则；【练习】合上默写三个函数。
"""
from __future__ import annotations  

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import TypedDict


# ---------- 1) 类型定义（静态提示，运行时不拦）----------

class Message(TypedDict):
    """相当于 TS 的 interface Message：只给 IDE/mypy 看，运行时还是普通 dict。"""
    role: str
    content: str


class Report(TypedDict):
    """结构化输出的目标形状：检验报告的关键字段。"""
    device: str      # 设备名称
    result: str      # 检验结论：合格 / 不合格 / 待复检
    temp: int        # 温度读数


# ---------- 2) 输出解析器：把模型的自由文本变成 dict ----------

def parse_json(text: str) -> dict:
    """模型文本 → dict。对应 JS 的 JSON.parse，但多一步：剥掉 ```json 代码块包裹。"""
    cleaned = text.strip()
    # 模型爱用 markdown 代码块包住 JSON，先剥掉
    if cleaned.startswith('```'):
        cleaned = cleaned.split('\n', 1)[-1]      # 去掉首行 ```json
        cleaned = cleaned.rsplit('```', 1)[0]      # 去掉末尾 ```
    return json.loads(cleaned.strip())


# ---------- 3) schema 校验：Python 的"zod.parse" ----------

def validate(data: dict, required: dict[str, type]) -> list[str]:
    """
    检查必填字段 + 类型。返回错误清单，空列表表示通过。
    对应 JS：zod 的 schema.parse() 失败会抛错；这里返回错误列表，更好打印。
    """
    errors: list[str] = []
    for field, expected in required.items():
        if field not in data:
            errors.append(f'缺少字段: {field}')
        elif not isinstance(data[field], expected):
            # bool 是 int 的子类，单独排除，避免 True 被当成温度 1
            if expected is int and isinstance(data[field], bool):
                errors.append(f'字段 {field} 类型错误: 期望 int，实际 bool')
            else:
                errors.append(f'字段 {field} 类型错误: 期望 {expected.__name__}')
        elif field == 'temp' and not (0 <= data[field] <= 300):
            # 用 and/or（不是 & / |）；链式比较 0<=x<=300 是 Python 写法
            # 放在 elif 链里：字段缺失或类型错时跳过，避免 KeyError / 类型比较报错
            errors.append(f'字段 {field} 取值范围错误，期望 0~300')
    return errors


REPORT_SCHEMA: dict[str, type] = {'device': str, 'result': str, 'temp': int}


# ---------- 4) LLM 客户端（带类型注解）----------

class LLMClient:
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url
        self.model = model

    def chat(self, messages: list[Message]) -> tuple[str, dict]:
        """发一次请求，返回 (回答文本, usage)。注解只是提示，运行错了还是错。"""
        payload = json.dumps({
            'model': self.model,
            'messages': messages,
            'stream': False,
        }).encode('utf-8')
        req = urllib.request.Request(
            self.base_url,
            data=payload,
            headers={
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + self.api_key,
            },
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                body = json.loads(resp.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            raise RuntimeError(f'HTTP {e.code}: {e.read().decode("utf-8", "ignore")}') from e
        except urllib.error.URLError as e:
            raise RuntimeError(f'网络错误: {e.reason}') from e
        return body['choices'][0]['message']['content'], body.get('usage', {})


# ---------- 5) 核心：让它输出结构化数据 + 校验 + 重试 ----------

SYSTEM_PROMPT = (
    '你是检验记录提取器。只输出 JSON，不要解释，不要 markdown 代码块。'
    '格式: {"device": "设备名", "result": "合格|不合格|待复检", "temp": 整数}'
)


def ask_structured(client: LLMClient, user_text: str, schema: dict[str, type], retries: int = 1) -> Report:
    """
    完整链路：让模型输出 JSON → 解析 → 校验 → 失败就带错误重试一次。
    这就是"输出解析器"在 Agent 里的作用：把自由文本变成代码能读的结构。
    """
    messages: list[Message] = [
        {'role': 'system', 'content': SYSTEM_PROMPT},
        {'role': 'user', 'content': user_text},
    ]
    for attempt in range(retries + 1):
        raw, usage = client.chat(messages)
        print(f'[第 {attempt + 1} 次] usage={usage}')
        try:
            data = parse_json(raw)
            errors = validate(data, schema)
            if not errors:
                return data  # type: ignore[return-value]
            # 校验没过：把错误喂回去让它改（这是 retry 的意义）
            print('  校验未过:', '；'.join(errors))
            messages.append({'role': 'assistant', 'content': raw})
            messages.append({'role': 'user', 'content': f'上面的输出有问题：{"；".join(errors)}。请只重新输出合法 JSON。'})
        except json.JSONDecodeError as e:
            print('  JSON 解析失败:', e)
            messages.append({'role': 'assistant', 'content': raw})
            messages.append({'role': 'user', 'content': '你输出的不是合法 JSON，请只输出 JSON 本体，不要任何解释。'})
    raise RuntimeError(f'{retries + 1} 次尝试后仍未得到合法结构')


# ---------- 6) dry 模式：离线测解析/校验逻辑，不花钱 ----------

def run_dry() -> None:
    print('=== dry 模式：测 parse_json + validate ===')
    samples = [
        '{"device": "锅炉", "result": "合格", "temp": 78}',
        '```json\n{"device": "压力容器", "result": "待复检"}\n```',  # 少 temp
        '{"device": "长输管道", "result": "合格", "temp": "很热"}',   # temp 类型错
        '{"device": "超期", "result": "1级", "temp": 301}',   # temp 取值错误
    ]
    for text in samples:
        print('\n原文:', repr(text))
        try:
            data = parse_json(text)
            errors = validate(data, REPORT_SCHEMA)
            print('解析结果:', data)
            print('校验:', '通过' if not errors else errors)
        except json.JSONDecodeError as e:
            print('解析失败:', e)


def main() -> None:
    if '--dry' in sys.argv:
        run_dry()
        return

    here = Path(__file__).resolve().parent
    # 复用 D2 的 load_env 写法（这里是最小版）
    env: dict[str, str] = {}
    for line in (here / '.env').read_text(encoding='utf-8').splitlines():
        if '=' in line and not line.strip().startswith('#'):
            k, v = line.split('=', 1)
            env[k.strip()] = v.strip().strip('"').strip("'")

    client = LLMClient(
        env.get('DEEPSEEK_API_KEY', ''),
        'https://api.deepseek.com/chat/completions',
        'deepseek-flash',
    )
    report = ask_structured(client, '3号锅炉今天检验合格，温度读数78度', REPORT_SCHEMA)
    print('\n=== 结构化结果 ===')
    print(json.dumps(report, ensure_ascii=False))


if __name__ == '__main__':
    main()
