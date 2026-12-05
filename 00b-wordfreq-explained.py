# -*- coding: utf-8 -*-
"""
把 00-python-basics.py 第 9 节「统计词频」拆成最啰嗦、最好懂的版本。
先用一个写死的小句子练，看每一步打印出来的中间结果；再对照紧凑版。
运行：python 00b-wordfreq-explained.py
"""

print("=== 先用一句写死的话练，不管文件 ===")

# 第 1 步：准备一段文字。真实版是从文件读，这里先写死，专心看「统计」。
content = "你好 世界 你好 Python"
print("第1步 content =", repr(content), "← 一整串文字")

# 第 2 步：按空白切成一堆词。split() 默认按空格/换行切。
words = content.split()
print("第2步 words   =", words, "← 列表，4 个元素")

# 第 3 步：数每个词出现几次。
# 用最笨的写法：拿空白处看一眼，有就 +1，没有就新建。
freq = {}
for w in words:
    if w in freq:
        freq[w] = freq[w] + 1
    else:
        freq[w] = 1
print("第3步 freq    =", freq, "← 字典：词 → 次数")

# 上面 5 行，紧凑版写成 1 行：
#     freq[w] = freq.get(w, 0) + 1
# get(w, 0) 的意思：字典里有 w 就取它的值；没有就当 0。
# 所以第一次见「你好」：0 + 1 = 1；第二次见：1 + 1 = 2。

# 第 4 步：按次数从多到少排序，只留前 5 个。
# freq.items() 把字典变成一对一对的 [("你好", 2), ("世界", 1), ...]
# key=lambda pair: pair[1] 意思是「拿每对的第 2 个（次数）来排」
# reverse=True 是从大到小；[:5] 是只要前 5 个。
top = sorted(freq.items(), key=lambda pair: pair[1], reverse=True)[:5]
print("第4步 top     =", top, "← 排好序的列表")

# 第 5 步：打印。top 里每个元素是 (词, 次数)，直接拆给两个变量。
print("第5步 打印结果：")
for word, n in top:
    print("   ", word, ":", n, "次")

print("\n=== 再回到真实版：换成读文件 + 清理标点 ===")

from pathlib import Path

# __file__ 是「这个脚本自己」，parent 是它所在的文件夹，/ 是拼接路径。
# 整句意思：找到和脚本放在同一个文件夹里的 d2-config.json。
sample = Path(__file__).resolve().parent / "d2-config.json"

if sample.exists():                       # 文件存在才继续，不存在就跳过
    content = sample.read_text(encoding="utf-8")   # 读成一整串文字
    words = []                            # 先准备一个空列表

    # 真实版那行列表推导式，展开就是下面这个循环：
    for w in content.split():             # 按空白切开
        cleaned = w.strip('":,{}')        # 削掉词两头的 json 标点
        if cleaned:                       # 削完要是空字符串就丢掉
            words.append(cleaned)         # 收进列表

    print("清理后的前 8 个词：", words[:8])

    freq = {}
    for w in words:
        freq[w] = freq.get(w, 0) + 1      # 紧凑版计数
    top = sorted(freq.items(), key=lambda pair: pair[1], reverse=True)[:5]
    for word, n in top:
        print("   ", word, ":", n, "次")
else:
    print("找不到 d2-config.json，跳过")

print("\n看懂这个展开版，再回头看 00-python-basics.py 第 9 节就顺了。")
