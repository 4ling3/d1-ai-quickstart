 # -*- coding: utf-8 -*-
"""
Python 基础入门（零依赖，直接跑）
覆盖资料 D1 上午欠的部分：类型、字符串、list/dict/set、条件、循环、函数。
运行：python 00-python-basics.py
每一节都有输出，能跑完就说明这一节学完了；注释逐行解释「为什么」。
"""
from pathlib import Path

# ============ 第 1 节：变量与类型（约 3 分钟）============
# Python 不需要声明类型，赋值即定义；这点跟 JS 的 let/const 类似。
name = "小庆"           # str 字符串
age = 26                # int 整数
height = 1.62           # float 浮点
is_fulltime = True      # bool 布尔，注意首字母大写（JS 是 true）

# type() 能看真实类型；f-string 把变量嵌进字符串，比 + 拼接好用得多。
print("=== 1. 变量与类型 ===")
print(type(name), type(age), type(height), type(is_fulltime))
print(f"{name} 今年 {age} 岁，全职学习：{is_fulltime}")
# 坑：str + int 会报错，必须先把数字转成字符串 str(age)。
# print(name + age)  # 取消注释试试，会看到 TypeError

# ============ 第 2 节：字符串（约 4 分钟）============
print("\n=== 2. 字符串 ===")
text = "  Hello, DeepSeek API  "
print(text.strip())              # 去首尾空格，读 .env 时天天用
print(text.lower())              # 转小写
print(text.replace("DeepSeek", "OpenAI"))  # 替换
print("-".join(["a", "b", "c"])) # 用分隔符拼接列表
# f-string 里还能写表达式，这是格式化输出最常用写法：
print(f"长度={len(text)}，是否含 API={'API' in text}")

# ============ 第 3 节：list 列表（约 5 分钟）============
# list 对应 JS 的数组，但方法名不同：append 而不是 push。
print("\n=== 3. list ===")
messages = ["system", "user"]
messages.append("assistant")     # 尾部追加
messages.insert(0, "tool")       # 按位置插入
print(messages)
print(messages[1:3])             # 切片：取下标 1 到 2（不含 3）
print(messages[-1])              # 负数下标：-1 是最后一个
del messages[0]                  # 按下标删除
print("删除后：", messages)

# ============ 第 4 节：dict 字典（约 5 分钟）============
# dict 对应 JS 的对象，但取值用 [] 或 get，不能用点号。
print("\n=== 4. dict ===")
usage = {"prompt_tokens": 57, "completion_tokens": 17, "total_tokens": 74}
print(usage["total_tokens"])     # 存在时直接取
print(usage.get("cached_tokens", 0))  # 不存在时用默认值，不报错
usage["total_tokens"] = 80       # 改值
for key, value in usage.items(): # 遍历键值对
    print(f"  {key} = {value}")
# 坑：直接取不存在的键会 KeyError，读 API 返回的可选字段用 get 更安全。

# ============ 第 5 节：set 集合（约 3 分钟）============
# set 自动去重，适合「一批 key 里有哪些重复」。
print("\n=== 5. set ===")
a = {1, 2, 3, 3, 4}
b = {3, 4, 5}
print("去重后：", a)
print("交集：", a & b)   # 两边都有
print("并集：", a | b)   # 合起来
print("差集：", a - b)   # 只有 a 有

# ============ 第 6 节：条件（约 3 分钟）============
# if / elif / else，冒号 + 缩进是语法的一部分（JS 用大括号）。
print("\n=== 6. 条件 ===")
balance = 0
if balance < 0:
    print("欠费")
elif balance == 0:
    print("余额为 0，调用会返回 HTTP 402")
else:
    print(f"余额 {balance}，可以调用")
# 坑：缩进必须一致，别混 Tab 和空格；同一层用 4 个空格。

# ============ 第 7 节：循环（约 4 分钟）============
print("\n=== 7. 循环 ===")
total = 0
for i in range(1, 5):    # 1,2,3,4（不含 5）
    total += i
print("1+2+3+4 =", total)

# while 版：条件是「继续循环的条件」
count = 3
while count > 0:
    print(f"  倒计时 {count}")
    count -= 1           # Python 没有 count--，用 -= 1

# ============ 第 8 节：函数（约 5 分钟）============
# def 定义函数；参数默认值只在「没传」时生效。
print("\n=== 8. 函数 ===")

def greet(who, prefix="你好"):
    """返回一句问候语。"""
    return f"{prefix}，{who}"

print(greet("小庆"))
print(greet("小庆", "早上好"))

# 坑（资料专门点名的）：可变对象做默认参数会跨调用累积。
def bad_append(item, box=[]):   # 错误示范
    box.append(item)
    return box
box1 = ["1"]
print("第一次：", bad_append("a",box1))
print("第一次：", bad_append("1a",box1))
print("第二次：", bad_append("b",[]))  # 会变成 ['a','b']，不是 ['b']
print("第二次：", bad_append("c"))  # 会变成 ['a','b']，不是 ['b']

def good_append(item, box=None):  # 正确写法
    if box is None:
        box = []
    box.append(item)
    return box
print("正确第一次：", good_append("a"))
print("正确第二次：", good_append("b"))  # 干净的 ['b']

# ============ 第 9 节：综合练习——统计词频（约 8 分钟）============
# 资料要求「能写读文件统计词频的脚本」，这就是最小版本。
print("\n=== 9. 综合练习：统计词频 ===")
sample = Path(__file__).resolve().parent / "d2-config.json"
if sample.exists():
    content = sample.read_text(encoding="utf-8")
    print(content)
    # 简单按空白切词；真实场景要用正则或分词库，这里只练流程。
    words = [w.strip('":,{}') for w in content.split() if w.strip('":,{}')]
    print(words)
    freq = {}
    for w in words:
        freq[w] = freq.get(w, 0) + 1
    top = sorted(freq.items(), key=lambda pair: pair[1], reverse=True)[:5]
    for word, n in top:
        print(f"  {word}: {n} 次")
else:
    print("  找不到 d2-config.json，跳过")

print("\n全部跑完 = Python 基础入门完成。下一步跑 07-python-llm.py。")
