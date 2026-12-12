# -*- coding: utf-8 -*-
"""
L5 · Python 并发：asyncio.gather 同时发 3 个请求。
环境：Python 3.9+（本机已统一到 3.12.9；asyncio.to_thread 是 3.9 才加入的）
用法：python L5-async-gather.py
对比：先串行 3 次计时，再并发 3 次计时，看耗时差。

关键点（也是面试考点）：
1) urllib 是同步库，直接用它发请求没法并发；用 asyncio.to_thread 把同步调用丢进线程池。
2) asyncio.gather 把多个协程同时跑起来，总耗时约等于最慢的那个，而不是三个相加。
3) return_exceptions=True 时，某个请求失败不会拖垮其他请求——这是"部分失败"的兜底手法。

【默写范围】全文件只有两处标了 ==== 【练习·默写区】 ==== 的代码要合上资料手写：
  ① ask_async() 里的那一行 to_thread
  ② 并发段的 tasks 列表 + gather 调用
其余（读 .env、发请求、计时、打印、串行段）【理解】即可，不用背。
"""
import asyncio
import json
import time
import urllib.request
from pathlib import Path

BASE_URL = "https://api.deepseek.com/chat/completions"
MODEL = "deepseek-flash"


def load_env(path):
    """逐行读 .env，返回字典（和 07-python-llm.py 里同一个函数）。"""
    result = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        result[key.strip()] = value.strip().strip('"').strip("'")
    return result


def ask_sync(api_key, question):
    """同步发一次请求，返回 (回答, 耗时秒)。这个函数本身不会并发。"""
    payload = json.dumps({
        "model": MODEL,
        "messages": [{"role": "user", "content": question}],
        "stream": False,
    }).encode("utf-8")
    req = urllib.request.Request(
        BASE_URL,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
    )
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    cost = time.perf_counter() - t0
    answer = data["choices"][0]["message"]["content"] or ""
    return answer, cost


# ==== 【练习·默写区 ①】合上资料，手写这一行：把同步函数丢进线程池 ====
async def ask_async(api_key, question):
    """把同步的 ask_sync 丢进线程池，这样多个请求才能真正同时跑。"""
    return await asyncio.to_thread(ask_sync, api_key, question)
# ==== 默写区 ① 结束 ====


QUESTIONS = [
    "用一句话解释什么是 API Key",
    "用一句话解释什么是同源策略",
    "用一句话解释什么是流式输出",
]


async def main():
    env = load_env(Path(__file__).with_name(".env"))
    api_key = env.get("DEEPSEEK_API_KEY", "")
    if not api_key or api_key.startswith("sk-在这里"):
        raise ValueError("API Key 缺失或仍是模板占位文字")

    print("【串行】一个接一个发请求")
    serial_times = []
    for q in QUESTIONS:
        answer, cost = ask_sync(api_key, q)
        serial_times.append(cost)
        print(f"  {cost:5.2f}s | {q} -> {answer.splitlines()[0][:40]}")
    serial_total = sum(serial_times)
    print(f"  串行总耗时：{serial_total:.2f}s\n")

    print("【并发】asyncio.gather 同时发 3 个")
    started = time.perf_counter()
    # ==== 【练习·默写区 ②】合上资料，手写这两行：建任务 + 并发兜底 ====
    tasks = [ask_async(api_key, q) for q in QUESTIONS]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    # ==== 默写区 ② 结束 ====
    parallel_total = time.perf_counter() - started

    for q, r in zip(QUESTIONS, results):
        if isinstance(r, Exception):
            print(f"  失败 | {q} -> {type(r).__name__}: {r}")
        else:
            print(f"  成功 | {q} -> {r[0].splitlines()[0][:40]}")
    print(f"  并发总耗时：{parallel_total:.2f}s")
    if parallel_total > 0 and not any(isinstance(r, Exception) for r in results):
        print(f"\n加速比：{serial_total / parallel_total:.1f} 倍（串行{serial_total:.2f}s / 并发{parallel_total:.2f}s）")
    else:
        print("\n加速比：本次有请求失败，数字无意义，先修失败再测")
    print("\n【面试怎么说】串行耗时约等于三次相加；并发约等于最慢那一次。")
    print("urllib 是同步的，靠 asyncio.to_thread 丢进线程池才并发；")
    print("gather 加 return_exceptions=True 时，单个失败不会拖垮其他请求。")


if __name__ == "__main__":
    asyncio.run(main())
