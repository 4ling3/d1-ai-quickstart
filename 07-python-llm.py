# -*- coding: utf-8 -*-
"""
D2 · Python 最小集实战：函数 + 文件读写 + json + 类与异常。
只用标准库，不需要 pip 装包；venv / pip 的用法见 D2-Git清单.md。
"""
import json
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = "https://api.deepseek.com/chat/completions"
MODEL = "deepseek-flash"


def load_env(path):
    """逐行读 .env，返回字典；跳过空行和 # 注释。"""
    result = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        result[key.strip()] = value.strip().strip('"').strip("'")
    return result


class LLMClient:
    """把一次 API 调用封装成类：初始化拿 Key，chat 负责发请求。"""

    def __init__(self, api_key, base_url=BASE_URL, model=MODEL):
        if not api_key or api_key.startswith("sk-在这里"):
            raise ValueError("API Key 缺失或仍是模板占位文字")
        self.api_key = api_key
        self.base_url = base_url
        self.model = model

    def chat(self, messages):
        """发一次非流式请求，返回 (回答文本, usage 字典)。"""
        payload = json.dumps({
            "model": self.model,
            "messages": messages,
            "stream": False,
        }).encode("utf-8")
        request = urllib.request.Request(
            self.base_url,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer " + self.api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                body = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "ignore")
            raise RuntimeError("HTTP %s: %s" % (error.code, detail)) from error
        except urllib.error.URLError as error:
            raise RuntimeError("网络错误：%s" % error.reason) from error
        return body["choices"][0]["message"]["content"], body.get("usage", {})


def main():
    """程序入口：读 .env → 读配置 json → 调一次模型 → 打印结果。"""
    here = Path(__file__).resolve().parent
    env = load_env(here / ".env")
    client = LLMClient(env.get("DEEPSEEK_API_KEY", ""))

    config_path = here / "d2-config.json"
    config = json.loads(config_path.read_text(encoding="utf-8"))

    answer, usage = client.chat([
        {"role": "system", "content": config["system"]},
        {"role": "user", "content": config["question"]},
    ])
    print("[回答]", answer)
    print("[用量]", json.dumps(usage, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, KeyError, OSError) as error:
        print("[失败]", error)
        raise SystemExit(1)
