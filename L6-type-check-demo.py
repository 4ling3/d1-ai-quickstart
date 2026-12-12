# -*- coding: utf-8 -*-
"""
L6 · 类型注解"运行时不强制、静态检查才报错"的最小演示

对比跑法：
    python L6-type-check-demo.py          # ① 直接跑：解释器忽略注解，不报错
    python -m mypy L6-type-check-demo.py  # ② 静态检查：三处类型错误全被抓出

错误效果（两件事同时成立，正是要记住的结论）：
  - 注解本身解释器不检查：第 19 行 temp: int = "78" 写错，python 跑到那行也不报错（注解被忽略）。
  - 但类型错迟早在运行时炸：第 22 行 add("1", 2) 执行时 str + int 触发 TypeError。
  - mypy 能在运行之前就把这两处全抓出来——这才是类型检查的价值：提前发现，不用等崩。
"""
from __future__ import annotations


def add(a: int, b: int) -> int:
    return a + b


# 错误 1：给 int 变量赋字符串
temp: int = "78"

# 错误 2：函数要 int，传了字符串（python 跑会得到 "12" 字符串拼接，不报错但结果错）
total = add("1", 2)

print("temp =", temp, "| total =", total)
