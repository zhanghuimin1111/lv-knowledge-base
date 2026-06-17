# Python 基础速通 —— 从零到能看懂/修改 AI 生成的代码

> **适用人群**：学过一点但忘了 / 零基础但需要用 Python 做 AI 自动化
> **目标**：看完能看懂 AI 写的 Python 代码、能调试简单报错、能把报错信息丢给 AI 修
> **预计时间**：每天 2 小时，10-14 天过完一遍，后续当词典查

---

## 目录

1. [环境搭建：让 Python 跑起来](#1-环境搭建让-python-跑起来)
2. [变量与数据类型](#2-变量与数据类型)
3. [输入与输出](#3-输入与输出)
4. [运算符](#4-运算符)
5. [条件判断](#5-条件判断)
6. [循环](#6-循环)
7. [列表（List）](#7-列表list)
8. [元组（Tuple）](#8-元组tuple)
9. [字典（Dict）](#9-字典dict)
10. [集合（Set）](#10-集合set)
11. [字符串操作](#11-字符串操作)
12. [函数](#12-函数)
13. [文件读写](#13-文件读写)
14. [异常处理](#14-异常处理)
15. [模块与包](#15-模块与包)
16. [面向对象基础](#16-面向对象基础)
17. [JSON 数据处理](#17-json-数据处理)
18. [常用标准库速查](#18-常用标准库速查)
19. [自动化脚本必备知识点](#19-自动化脚本必备知识点)
20. [AI 代码中常见的 Python 模式](#20-ai-代码中常见的-python-模式)

---

## 1. 环境搭建：让 Python 跑起来

### 1.1 安装 Python

1. 去 [python.org](https://python.org) 下载最新版（3.11+）
2. 安装时 **务必勾选 "Add Python to PATH"**（这一步最重要）
3. 验证安装：打开终端（Windows Terminal 或 CMD），输入：

```bash
python --version
# 应该输出类似：Python 3.12.0
```

### 1.2 写第一行代码

创建一个文件 `hello.py`，内容：

```python
print("Hello, Python!")
```

运行：

```bash
python hello.py
```

### 1.3 VS Code 配置

1. 装 VS Code
2. 装 Python 扩展（插件市场搜 "Python"，装微软官方的）
3. 打开你的 `.py` 文件，右上角点 ▶ 就能运行

### 1.4 三种运行 Python 的方式

| 方式 | 怎么用 | 什么时候用 |
|------|--------|-----------|
| **脚本运行** | `python 文件名.py` | 运行完整程序 |
| **交互模式** | 终端输入 `python` 回车 | 快速测试一两行代码 |
| **VS Code 运行** | 点右上角 ▶ | 日常开发最常用 |

---

## 2. 变量与数据类型

### 2.1 变量：给数据起个名字

```python
name = "张三"        # 字符串
age = 25             # 整数
height = 1.75        # 浮点数（小数）
is_student = True    # 布尔值（True / False）
```

**命名规则**：
- 只能用字母、数字、下划线
- 不能以数字开头
- 区分大小写（`name` 和 `Name` 是两个变量）
- 惯例用 `snake_case`：`user_name`、`total_price`

### 2.2 四大基本数据类型

```python
# ① 整数 int
count = 100
negative = -50

# ② 浮点数 float
price = 19.99
pi = 3.14159

# ③ 字符串 str —— 用单引号或双引号包起来
message = "hello"
path = 'd:/data/files'

# ④ 布尔值 bool —— 只有 True 和 False 两个值
is_done = True
has_error = False
```

### 2.3 检查类型

```python
type(42)        # <class 'int'>
type("hello")   # <class 'str'>
type(3.14)      # <class 'float'>
type(True)      # <class 'bool'>
```

### 2.4 类型转换

```python
int("42")       # "42" → 42
str(100)        # 100 → "100"
float("3.14")   # "3.14" → 3.14
bool(0)         # → False（0 是 False，非 0 是 True）
bool("")        # → False（空字符串是 False）
```

---

## 3. 输入与输出

### 3.1 print() —— 输出到屏幕

```python
print("你好")
print("年龄：", 25)          # 逗号会自动加空格
print(f"我叫{name}，今年{age}岁")  # f-string，最常用
```

### 3.2 input() —— 从键盘读取

```python
name = input("请输入你的名字：")    # 返回的一定是字符串
age = int(input("请输入年龄："))    # 需要数字时要转换
```

---

## 4. 运算符

### 4.1 算术运算符

```python
a = 10
b = 3

a + b    # 13   加
a - b    # 7    减
a * b    # 30   乘
a / b    # 3.333...  除（总是浮点数）
a // b   # 3    整除（向下取整）
a % b    # 1    取余（模运算）
a ** b   # 1000 幂运算（10³）
```

### 4.2 比较运算符（结果都是布尔值）

```python
a == b   # 等于
a != b   # 不等于
a > b    # 大于
a < b    # 小于
a >= b   # 大于等于
a <= b   # 小于等于
```

### 4.3 逻辑运算符

```python
# and：两边都为 True 才为 True
(5 > 3) and (10 > 8)    # True
(5 > 3) and (10 < 8)    # False

# or：只要一边为 True 就为 True
(5 > 3) or (10 < 8)     # True

# not：取反
not (5 > 3)             # False
not False               # True
```

### 4.4 赋值运算符

```python
x = 10
x += 5    # x = x + 5 → 15
x -= 3    # x = x - 3 → 12
x *= 2    # x = x * 2 → 24
x /= 4    # x = x / 4 → 6.0
```

---

## 5. 条件判断

### 5.1 if / elif / else

```python
score = 85

if score >= 90:
    print("优秀")
elif score >= 80:
    print("良好")
elif score >= 60:
    print("及格")
else:
    print("不及格")
```

### 5.2 缩进是关键

Python 用缩进（通常 4 个空格）来表示代码块。缩进不对，代码就报错：

```python
if True:
    print("这行缩进了")   # ✅ 属于 if 块
print("这行没缩进")       # ✅ 不在 if 块里，总会执行
```

### 5.3 三元表达式（一行 if/else）

```python
# 如果 age >= 18，status = "成年"，否则 status = "未成年"
status = "成年" if age >= 18 else "未成年"
```

### 5.4 in 关键字（检查成员）

```python
"a" in "apple"           # True
3 in [1, 2, 3, 4]       # True
"key" in {"key": "val"} # True（检查字典的键）
```

---

## 6. 循环

### 6.1 for 循环 —— 遍历序列

```python
# 遍历列表
fruits = ["苹果", "香蕉", "橘子"]
for fruit in fruits:
    print(fruit)

# 遍历字符串
for char in "Hello":
    print(char)

# 遍历数字范围
for i in range(5):       # 0, 1, 2, 3, 4
    print(i)

for i in range(2, 6):    # 2, 3, 4, 5
    print(i)

for i in range(0, 10, 2): # 0, 2, 4, 6, 8（步长 2）
    print(i)
```

### 6.2 while 循环 —— 条件为真就一直跑

```python
count = 0
while count < 5:
    print(f"第{count}次")
    count += 1
```

### 6.3 break 和 continue

```python
# break：直接退出循环
for i in range(10):
    if i == 5:
        break        # 到 5 就停
    print(i)         # 输出 0,1,2,3,4

# continue：跳过本次，继续下一次
for i in range(5):
    if i == 2:
        continue     # 跳过 2
    print(i)         # 输出 0,1,3,4
```

### 6.4 enumerate() —— 同时拿索引和值

```python
items = ["a", "b", "c"]
for index, value in enumerate(items):
    print(f"第{index}个是{value}")

# 输出：
# 第0个是a
# 第1个是b
# 第2个是c
```

---

## 7. 列表（List）

**列表是 Python 里最常用的数据结构。** 用 `[]` 表示，里面的元素可以修改、可以有重复。

### 7.1 创建列表

```python
empty = []                        # 空列表
numbers = [1, 2, 3, 4, 5]        # 整数列表
mixed = [1, "hello", 3.14, True]  # 可以混合类型
nested = [[1, 2], [3, 4]]         # 嵌套列表（二维数组）
```

### 7.2 访问元素（索引从 0 开始）

```python
fruits = ["苹果", "香蕉", "橘子", "葡萄"]

fruits[0]       # "苹果"（第一个）
fruits[1]       # "香蕉"
fruits[-1]      # "葡萄"（倒数第一个）
fruits[-2]      # "橘子"（倒数第二个）
```

### 7.3 切片（取一段）

```python
nums = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

nums[0:3]       # [0, 1, 2]        从索引 0 到 3（不含 3）
nums[2:5]       # [2, 3, 4]
nums[:4]        # [0, 1, 2, 3]     从头到索引 4
nums[5:]        # [5, 6, 7, 8, 9]  从索引 5 到末尾
nums[::2]       # [0, 2, 4, 6, 8]  每隔一个取一个
nums[::-1]      # [9, 8, 7, ..., 0] 倒序
```

### 7.4 增删改查

```python
fruits = ["苹果", "香蕉"]

# 增
fruits.append("橘子")           # 加到末尾 → ["苹果", "香蕉", "橘子"]
fruits.insert(1, "葡萄")        # 插入到索引 1 → ["苹果", "葡萄", "香蕉", "橘子"]
fruits.extend(["梨", "桃"])     # 合并另一个列表

# 删
fruits.remove("香蕉")           # 删除指定值（只删第一个）
popped = fruits.pop()           # 删除并返回最后一个
popped = fruits.pop(0)          # 删除并返回索引 0 的元素
del fruits[1]                   # 直接删除索引 1
fruits.clear()                  # 清空整个列表

# 改
fruits[0] = "西瓜"              # 直接赋值修改

# 查
len(fruits)                     # 列表长度
"苹果" in fruits                # True/False 检查是否存在
fruits.index("香蕉")            # 返回索引，不存在会报错
fruits.count("苹果")            # 统计出现次数
```

### 7.5 常用方法

```python
nums = [3, 1, 4, 1, 5, 9]
nums.sort()              # 原地排序 → [1, 1, 3, 4, 5, 9]
nums.sort(reverse=True)  # 降序 → [9, 5, 4, 3, 1, 1]
nums.reverse()           # 反转顺序
sorted(nums)             # 返回新排序列表，原列表不变
min(nums)                # 最小值
max(nums)                # 最大值
sum(nums)                # 求和
```

### 7.6 列表推导式（很重要！AI 代码里到处都是）

```python
# 普通写法
squares = []
for i in range(10):
    squares.append(i ** 2)

# 列表推导式（一行搞定）
squares = [i ** 2 for i in range(10)]           # [0, 1, 4, 9, 16, 25, 36, 49, 64, 81]

# 带条件的
evens = [i for i in range(20) if i % 2 == 0]    # 取偶数

# 嵌套的
pairs = [(x, y) for x in range(2) for y in "ab"]  # [(0,'a'),(0,'b'),(1,'a'),(1,'b')]
```

---

## 8. 元组（Tuple）

**和列表几乎一样，但不可修改。** 用 `()` 表示。

```python
point = (3, 4)
rgb = (255, 128, 0)

point[0]       # 3（可以访问）
point[1]       # 4
# point[0] = 5  # ❌ 报错！元组不可修改

len(point)     # 2
3 in point     # True

# 解包（unpack）
x, y = point   # x = 3, y = 4
a, b, c = rgb  # a = 255, b = 128, c = 0
```

**什么时候用元组**：当你有一组数据不希望被意外修改时（比如坐标、RGB 值、配置参数）。

---

## 9. 字典（Dict）

**键值对存储，是最重要的数据结构之一。** 用 `{}` 表示。JSON 数据的本质就是字典嵌套。

### 9.1 基本操作

```python
# 创建
user = {
    "name": "张三",
    "age": 25,
    "city": "北京"
}

empty = {}   # 空字典

# 访问
user["name"]           # "张三"
user.get("age")        # 25
user.get("phone", "无") # 键不存在时返回默认值 "无"，不会报错

# 修改 / 添加
user["age"] = 26       # 修改已有键
user["phone"] = "13800138000"  # 添加新键值对

# 删除
del user["city"]       # 删除键值对
popped = user.pop("age")  # 删除并返回值

# 检查
"name" in user         # True
len(user)              # 键的数量
```

### 9.2 遍历字典

```python
# 遍历键
for key in user:
    print(key)

# 遍历键和值
for key, value in user.items():
    print(f"{key}: {value}")

# 只遍历值
for value in user.values():
    print(value)

# 只遍历键
for key in user.keys():
    print(key)
```

### 9.3 字典推导式

```python
squares = {x: x**2 for x in range(5)}   # {0: 0, 1: 1, 2: 4, 3: 9, 4: 16}
```

### 9.4 嵌套字典（JSON 就是这个结构）

```python
order = {
    "order_id": 12345,
    "customer": {
        "name": "张三",
        "email": "zhangsan@email.com"
    },
    "items": [
        {"product": "手机", "price": 2999, "quantity": 1},
        {"product": "耳机", "price": 299, "quantity": 2}
    ]
}

# 访问嵌套数据
order["customer"]["name"]          # "张三"
order["items"][0]["price"]         # 2999
order["items"][1]["product"]       # "耳机"
```

---

## 10. 集合（Set）

**无序、不重复的元素集合。** 用 `{}` 或 `set()` 创建。用到的时候不多，但去重时很好用。

```python
# 创建
s = {1, 2, 3, 3, 3}     # {1, 2, 3}（自动去重）
empty = set()            # 空集合（不能用 {}，那是空字典）

# 操作
s.add(4)                 # 添加
s.remove(2)              # 删除（不存在会报错）
s.discard(5)             # 删除（不存在不报错）

# 集合运算
a = {1, 2, 3}
b = {2, 3, 4}
a | b        # {1, 2, 3, 4}   并集
a & b        # {2, 3}         交集
a - b        # {1}            差集（a 有但 b 没有）

# 去重（最常用）
numbers = [1, 2, 2, 3, 3, 3, 4]
unique = list(set(numbers))     # [1, 2, 3, 4]
```

---

## 11. 字符串操作

### 11.1 基本操作

```python
s = "  Hello, World!  "

len(s)                # 长度
s.strip()             # "Hello, World!"  去首尾空格
s.lower()             # "  hello, world!  "  全小写
s.upper()             # "  HELLO, WORLD!  "  全大写
s.replace("Hello", "Hi")  # "  Hi, World!  "  替换
s.startswith("  H")   # True
s.endswith("!  ")     # True
```

### 11.2 拆分与拼接

```python
# split：按分隔符拆分
"苹果,香蕉,橘子".split(",")     # ["苹果", "香蕉", "橘子"]
"a b c".split()                 # ["a", "b", "c"]（默认按空白字符）

# join：用分隔符拼接
",".join(["a", "b", "c"])       # "a,b,c"
" ".join(["Hello", "World"])    # "Hello World"
```

### 11.3 查找与判断

```python
s = "Hello World"
s.find("World")      # 6（返回索引，找不到返回 -1）
s.index("World")     # 6（返回索引，找不到会报错）
"World" in s         # True

s.isdigit()          # False  是否全是数字
s.isalpha()          # False  是否全是字母
s.isalnum()          # False  是否全是字母或数字
```

### 11.4 f-string（格式化字符串）—— 最重要！

```python
name = "张三"
age = 25
height = 1.75

# 基本用法
f"我叫{name}，今年{age}岁"

# 指定小数位数
f"身高{height:.2f}米"          # "身高1.75米"

# 指定宽度
f"|{name:10}|"                  # "|张三        |"（右对齐，占 10 位）
f"|{name:<10}|"                 # "|张三        |"（左对齐）
f"|{name:^10}|"                 # "|    张三    |"（居中）

# 千位分隔
f"{1000000:,}"                  # "1,000,000"
```

### 11.5 原始字符串（Windows 路径必备）

```python
# 不用原始字符串：
path = "d:\\桌面\\文件"     # 反斜杠要转义

# 用原始字符串：
path = r"d:\桌面\文件"      # 前缀 r，反斜杠不用转义
```

---

## 12. 函数

### 12.1 定义和调用

```python
def greet(name):
    """这个函数用来打招呼"""   # 文档字符串（docstring）
    return f"你好，{name}！"

result = greet("张三")    # result = "你好，张三！"
```

### 12.2 参数类型

```python
# 默认参数
def greet(name, greeting="你好"):
    return f"{greeting}，{name}！"

greet("张三")                 # "你好，张三！"
greet("张三", "早上好")        # "早上好，张三！"

# 关键字参数（传参时指定参数名，顺序无所谓）
greet(greeting="晚上好", name="李四")  # "晚上好，李四！"

# *args：接收任意数量的位置参数（打包成元组）
def sum_all(*nums):
    return sum(nums)

sum_all(1, 2, 3, 4, 5)       # 15

# **kwargs：接收任意数量的关键字参数（打包成字典）
def print_info(**info):
    for key, value in info.items():
        print(f"{key}: {value}")

print_info(name="张三", age=25, city="北京")
```

### 12.3 返回值

```python
# 可以返回多个值（实际是返回元组）
def get_stats(numbers):
    return min(numbers), max(numbers), sum(numbers)

smallest, largest, total = get_stats([1, 2, 3, 4, 5])
# smallest=1, largest=5, total=15

# 没有 return 的函数返回 None
def do_something():
    print("做了点事")

result = do_something()    # result 是 None
```

### 12.4 lambda 函数（匿名函数）

```python
# 普通写法
def add(x, y):
    return x + y

# lambda 写法（一行函数）
add = lambda x, y: x + y

# 常用于排序
students = [("张三", 85), ("李四", 92), ("王五", 78)]
students.sort(key=lambda s: s[1], reverse=True)  # 按分数降序
```

---

## 13. 文件读写

### 13.1 读文件

```python
# 方法一：一次性读全部（小文件用）
with open("data.txt", "r", encoding="utf-8") as f:
    content = f.read()              # 整个文件内容

# 方法二：逐行读（大文件用）
with open("data.txt", "r", encoding="utf-8") as f:
    for line in f:
        print(line.strip())         # strip() 去掉换行符

# 方法三：读成列表
with open("data.txt", "r", encoding="utf-8") as f:
    lines = f.readlines()           # ["第一行\n", "第二行\n", ...]
```

### 13.2 写文件

```python
# 'w'：覆盖写入（从头写，旧内容会被清空）
with open("output.txt", "w", encoding="utf-8") as f:
    f.write("第一行\n")
    f.write("第二行\n")

# 'a'：追加写入（在末尾添加）
with open("output.txt", "a", encoding="utf-8") as f:
    f.write("这是追加的一行\n")
```

### 13.3 文件模式速查

| 模式 | 含义 |
|------|------|
| `'r'` | 只读（默认） |
| `'w'` | 写入（覆盖） |
| `'a'` | 追加 |
| `'rb'` | 以二进制读（图片、PDF 等） |
| `'wb'` | 以二进制写 |
| `encoding='utf-8'` | 指定编码（中文必加） |

### 13.4 CSV 文件读写（自动化里非常常用）

```python
import csv

# 读 CSV
with open("data.csv", "r", encoding="utf-8") as f:
    reader = csv.reader(f)
    for row in reader:
        print(row)        # row 是列表，每列一个元素

# 读成字典格式
with open("data.csv", "r", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    for row in reader:
        print(row["列名"])  # 用列名访问

# 写 CSV
with open("output.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["姓名", "年龄", "城市"])      # 写标题行
    writer.writerow(["张三", 25, "北京"])          # 写数据行
    writer.writerows([["李四", 30, "上海"],         # 批量写多行
                      ["王五", 28, "广州"]])
```

---

## 14. 异常处理

**自动化脚本跑着跑着崩了，十有八九是没处理异常。这是必须掌握的。**

### 14.1 try / except

```python
try:
    number = int(input("输入数字："))
    result = 100 / number
    print(f"结果：{result}")
except ValueError:
    print("输入的不是数字！")
except ZeroDivisionError:
    print("不能除以零！")
except Exception as e:
    print(f"未知错误：{e}")
```

### 14.2 try / except / else / finally

```python
try:
    f = open("data.txt", "r")
    content = f.read()
except FileNotFoundError:
    print("文件不存在")
else:
    print("文件读取成功")      # 没有异常时执行
finally:
    f.close()                  # 无论如何都会执行（关资源）
```

### 14.3 with 语句自动管理（推荐代替 finally）

```python
# with 会自动关闭文件，不用自己写 close()
with open("data.txt", "r", encoding="utf-8") as f:
    content = f.read()
# 出了 with 块，文件自动关闭
```

### 14.4 常见异常类型

| 异常 | 触发场景 |
|------|---------|
| `ValueError` | 类型转换失败（`int("abc")`） |
| `TypeError` | 类型不匹配（`"a" + 1`） |
| `IndexError` | 列表索引越界 |
| `KeyError` | 字典键不存在 |
| `FileNotFoundError` | 文件不存在 |
| `ZeroDivisionError` | 除以零 |
| `ImportError` / `ModuleNotFoundError` | 导入模块失败 |
| `AttributeError` | 对象没有这个属性/方法 |

---

## 15. 模块与包

### 15.1 import：引入外部代码

```python
# 方式一：导入整个模块
import os
os.path.exists("file.txt")

# 方式二：只导入需要的
from os import path
path.exists("file.txt")

# 方式三：导入并起别名
import numpy as np          # 约定俗成的别名
import pandas as pd
np.array([1, 2, 3])

# 方式四：导入所有（不推荐，会污染命名空间）
from os import *
```

### 15.2 pip：安装第三方库

```bash
# 在终端里运行，不是在 Python 里
pip install requests        # 安装
pip install pandas openpyxl # 一次装多个
pip install requests==2.28.0  # 装指定版本
pip uninstall requests      # 卸载
pip list                    # 查看已安装的
pip freeze > requirements.txt  # 导出依赖列表
```

### 15.3 虚拟环境（避免版本冲突）

```bash
# 创建虚拟环境
python -m venv myenv

# 激活（Windows）
myenv\Scripts\activate

# 激活（Mac/Linux）
source myenv/bin/activate

# 退出
deactivate
```

### 15.4 自己写模块

```python
# my_utils.py 文件
def add(a, b):
    return a + b

def multiply(a, b):
    return a * b

# main.py 文件 —— 使用上面的模块
from my_utils import add, multiply
print(add(3, 5))        # 8
```

### 15.5 `if __name__ == "__main__"` 是什么？

```python
# my_script.py
def main():
    print("程序开始运行")

if __name__ == "__main__":
    main()
```

**解释**：当直接运行 `python my_script.py` 时，`__name__` 是 `"__main__"`，会执行 `main()`。但当这个文件被当作模块 `import` 时，`__name__` 就是文件名，不会执行 `main()`。这样既可以直接运行，也可以被别的代码引用。

---

## 16. 面向对象基础

**你不需要深入掌握，但 AI 生成的代码里全是类，必须能看懂。**

### 16.1 类和对象

```python
# 定义一个类（模板）
class Dog:
    # __init__：构造函数，创建对象时自动调用
    def __init__(self, name, age):
        self.name = name    # self.name 是实例属性
        self.age = age

    # 方法（类里的函数）
    def bark(self):
        return f"{self.name}说：汪！"

    def get_info(self):
        return f"{self.name}，{self.age}岁"

# 创建对象（实例化）
my_dog = Dog("旺财", 3)
your_dog = Dog("小白", 5)

my_dog.bark()           # "旺财说：汪！"
my_dog.get_info()       # "旺财，3岁"
```

### 16.2 self 是什么？

**self 代表"当前这个对象自己"**。调用 `my_dog.bark()` 时，self 就是 `my_dog`。

```python
# 下面两行等价：
my_dog.bark()          # 你这样写
Dog.bark(my_dog)       # Python 实际这样执行
```

### 16.3 继承（复用代码）

```python
# 父类
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."

# 子类继承父类
class Cat(Animal):
    def speak(self):                     # 重写父类方法
        return f"{self.name}说：喵！"

class Dog(Animal):
    def speak(self):
        return f"{self.name}说：汪！"

cat = Cat("小花")
cat.speak()    # "小花说：喵！"
```

### 16.4 特殊方法（双下划线方法）

```python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __str__(self):           # print() 时调用
        return f"Point({self.x}, {self.y})"

    def __repr__(self):          # 调试时调用
        return f"Point(x={self.x}, y={self.y})"

    def __eq__(self, other):     # == 比较时调用
        return self.x == other.x and self.y == other.y

p = Point(3, 4)
print(p)        # "Point(3, 4)"
```

---

## 17. JSON 数据处理

**JSON 是 API 调用和数据交换的通用语言——自动化里天天打交道。**

### 17.1 JSON 长什么样？

```json
{
  "name": "订单系统",
  "version": "1.0",
  "settings": {
    "max_retries": 3,
    "timeout": 30
  },
  "users": [
    {"id": 1, "name": "张三"},
    {"id": 2, "name": "李四"}
  ]
}
```

### 17.2 Python ↔ JSON 转换

```python
import json

# Python 对象 → JSON 字符串
data = {
    "name": "张三",
    "age": 25,
    "scores": [85, 90, 78]
}
json_str = json.dumps(data, ensure_ascii=False)  # ensure_ascii=False 保证中文不变成 \u
print(json_str)
# {"name": "张三", "age": 25, "scores": [85, 90, 78]}

# JSON 字符串 → Python 对象
json_text = '{"name": "李四", "age": 30}'
obj = json.loads(json_text)
print(obj["name"])     # "李四"
```

### 17.3 JSON 文件读写

```python
# 读 JSON 文件
with open("config.json", "r", encoding="utf-8") as f:
    config = json.load(f)       # 从文件读取并解析

# 写 JSON 文件
config = {"api_key": "xxx", "timeout": 30}
with open("config.json", "w", encoding="utf-8") as f:
    json.dump(config, f, ensure_ascii=False, indent=2)  # indent 让输出格式化
```

### 17.4 JSON 类型映射

| Python | JSON |
|--------|------|
| dict | object |
| list | array |
| str | string |
| int / float | number |
| True / False | true / false |
| None | null |

---

## 18. 常用标准库速查

这些都是 Python 自带的，不用 pip 安装。

### 18.1 os —— 操作系统操作

```python
import os

# 路径操作
os.getcwd()                      # 获取当前工作目录
os.chdir("d:/project")           # 切换工作目录
os.mkdir("new_folder")           # 创建文件夹
os.makedirs("a/b/c", exist_ok=True)  # 递归创建文件夹
os.listdir(".")                  # 列出文件夹内容

# 路径拼接（跨平台兼容）
path = os.path.join("folder", "subfolder", "file.txt")
# Windows: folder\subfolder\file.txt
# Mac/Linux: folder/subfolder/file.txt

os.path.exists(path)             # 路径是否存在
os.path.isfile(path)             # 是不是文件
os.path.isdir(path)              # 是不是文件夹
os.path.basename(path)           # "file.txt"（文件名）
os.path.dirname(path)            # "folder/subfolder"（目录部分）
os.path.splitext("file.txt")     # ("file", ".txt") 分扩展名

# 环境变量
os.environ.get("PATH")           # 读取环境变量
```

### 18.2 sys —— 系统相关

```python
import sys

sys.argv           # 命令行参数列表
sys.exit(0)        # 退出程序（0=正常，非0=异常）
sys.platform       # 平台标识（"win32"/"darwin"/"linux"）
```

### 18.3 pathlib —— 现代化路径操作（推荐）

```python
from pathlib import Path

# 创建路径对象
p = Path("d:/project/data/file.txt")

p.exists()         # 是否存在
p.is_file()        # 是否文件
p.is_dir()         # 是否目录
p.name             # "file.txt"
p.stem             # "file"（不含扩展名）
p.suffix           # ".txt"
p.parent           # Path("d:/project/data")

# 路径拼接
data_dir = Path("d:/project") / "data" / "files"    # 用 / 拼接！

# 遍历目录
for file in Path(".").glob("*.py"):    # 找所有 .py 文件
    print(file)

for file in Path(".").rglob("*.py"):   # 递归找所有 .py 文件
    print(file)

# 读写文件（不需要 with open）
content = Path("file.txt").read_text(encoding="utf-8")
Path("output.txt").write_text("Hello", encoding="utf-8")
```

### 18.4 datetime —— 日期时间

```python
from datetime import datetime, date, timedelta

now = datetime.now()                        # 当前日期时间
now.strftime("%Y-%m-%d %H:%M:%S")           # "2026-06-15 14:30:00"
now.strftime("%Y年%m月%d日")                 # "2026年06月15日"

# 解析字符串为日期
dt = datetime.strptime("2026-06-15", "%Y-%m-%d")

# 日期运算
tomorrow = now + timedelta(days=1)
one_week_ago = now - timedelta(weeks=1)
diff = datetime(2026, 7, 1) - now           # 时间差对象

# 常用格式代码：
# %Y = 四位年   %m = 月(01-12)   %d = 日(01-31)
# %H = 时(00-23)  %M = 分(00-59)  %S = 秒(00-59)
```

### 18.5 time —— 时间与延时

```python
import time

time.sleep(2)          # 暂停 2 秒（自动化里常用！）
time.time()            # 当前时间戳（秒，从 1970-01-01 起算）
```

### 18.6 random —— 随机数

```python
import random

random.randint(1, 10)       # 1-10 之间的随机整数
random.random()             # 0-1 之间的随机浮点数
random.choice(["a", "b", "c"])  # 随机选一个
random.shuffle(my_list)     # 随机打乱列表
```

### 18.7 re —— 正则表达式

```python
import re

text = "联系电话：13800138000，邮箱：test@example.com"

# 查找
phone = re.search(r"\d{11}", text)          # 找第一个匹配
if phone:
    print(phone.group())                    # "13800138000"

emails = re.findall(r"[\w.]+@\w+\.\w+", text)  # 找所有匹配 → list

# 替换
cleaned = re.sub(r"\d{11}", "****", text)   # 把手机号换成 ****

# 常用正则：
# \d = 数字  \w = 字母数字下划线  \s = 空白字符
# . = 任意字符  * = 0次或多次  + = 1次或多次
# {n} = n次  {n,m} = n到m次  ? = 0次或1次
# ^ = 开头  $ = 结尾
```

---

## 19. 自动化脚本必备知识点

以下是你做 AI 自动化时最高频出现的几个第三方库。

### 19.1 requests —— HTTP 请求（API 调用）

```python
import requests

# GET 请求
response = requests.get("https://api.example.com/users")
print(response.status_code)     # 200 表示成功
print(response.json())          # 解析 JSON 响应
print(response.text)            # 原始文本

# 带参数的 GET
params = {"page": 1, "limit": 20}
response = requests.get("https://api.example.com/users", params=params)

# POST 请求（提交数据）
data = {"name": "张三", "email": "test@example.com"}
response = requests.post("https://api.example.com/users", json=data)

# 带请求头
headers = {
    "Authorization": "Bearer YOUR_TOKEN",
    "Content-Type": "application/json"
}
response = requests.get("https://api.example.com/data", headers=headers)
```

### 19.2 python-dotenv —— 管理敏感信息

```bash
pip install python-dotenv
```

```python
# .env 文件（不要提交到 Git！）
# API_KEY=sk-xxxxx
# PASSWORD=123456

import os
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("API_KEY")    # 读取环境变量
```

### 19.3 openpyxl —— 读写 Excel

```bash
pip install openpyxl
```

```python
from openpyxl import Workbook, load_workbook

# 创建新 Excel
wb = Workbook()
ws = wb.active
ws["A1"] = "姓名"
ws["B1"] = "年龄"
ws.append(["张三", 25])
ws.append(["李四", 30])
wb.save("output.xlsx")

# 读已有 Excel
wb = load_workbook("data.xlsx")
ws = wb.active
for row in ws.iter_rows(values_only=True):
    print(row)          # 每行是一个元组
```

### 19.4 subprocess —— 调用系统命令

```python
import subprocess

# 执行命令并获取输出
result = subprocess.run(["ping", "baidu.com", "-n", "1"],
                       capture_output=True, text=True, encoding="gbk")
print(result.stdout)     # 命令的输出
print(result.returncode) # 0 = 成功
```

---

## 20. AI 代码中常见的 Python 模式

### 20.1 类型注解

AI 写的代码经常带类型注解，不影响运行但能帮你看懂：

```python
def process(items: list[str], count: int) -> dict:
    """参数是字符串列表和整数，返回字典"""
    return {"items": items, "count": count}
```

### 20.2 装饰器

```python
# @ 开头的就是装饰器，本质是"给函数套一层功能"
# 最常见的是 @staticmethod、@classmethod、@property

# Flask/FastAPI 路由（Web 开发）
@app.route("/hello")
def hello():
    return "Hello World!"
```

### 20.3 上下文管理器

```python
# with 语句就是在用上下文管理器
# 你可以自己定义一个：
class ManagedFile:
    def __init__(self, name):
        self.name = name
    def __enter__(self):
        self.file = open(self.name, 'w')
        return self.file
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.file.close()

with ManagedFile("test.txt") as f:
    f.write("hello")
```

### 20.4 生成器（yield）

```python
# yield 出来的函数叫生成器，一个一个返回，省内存
def count_up_to(n):
    i = 0
    while i < n:
        yield i
        i += 1

for num in count_up_to(5):
    print(num)       # 0, 1, 2, 3, 4
```

---

## 附录 A：Python 代码阅读口诀

当你看到一段不懂的 AI 代码时，按这个顺序拆：

1. **先看 import** —— 引入了什么库，就能猜出代码在干什么
2. **找函数 def** —— 每个函数做一件独立的事，函数名通常已经说明了功能
3. **看 if/else** —— 在哪里做了分支，不同条件做了什么
4. **看循环 for** —— 在遍历什么、对每个元素做了什么
5. **找变量** —— 哪些是关键变量（通常名字最长的那些）
6. **忽略装饰器和类型注解** —— 新手阶段可以跳过不看

## 附录 B：报错信息怎么看

```python
Traceback (most recent call last):
  File "d:/demo/script.py", line 5, in <module>
    print(numbers[10])
          ~~~~~~~^^^^
IndexError: list index out of range
```

拆解：
- `script.py` → 哪个文件出错了
- `line 5` → 第几行（去 VS Code 里 `Ctrl+G` 直接跳转）
- `IndexError` → 什么类型的错误
- `list index out of range` → 具体原因（列表索引越界）

**把整个 Traceback 复制丢给 Claude，它就能帮你修。**

## 附录 C：速查表

```python
# === 最常用 20 行 ===
len(x)              # 长度
type(x)             # 类型
print(f"{var=}")    # 调试打印
int(x) / str(x)     # 类型转换
x in y              # 检查成员
sorted([3,1,2])     # 排序
range(n)            # 0 到 n-1
enumerate(lst)      # 索引+值
lst.append(x)       # 加到尾
lst.pop()           # 去尾
d.get(key, default) # 安全取值
d.items()           # 遍历键值对
with open() as f:   # 读文件
try/except          # 异常处理
json.loads(s)       # JSON→dict
import x            # 导模块
if __name__ == ...  # 入口
.strip() / .split() # 字符串处理
f"{x:.2f}"          # 格式化
open(r"path")       # 原始字符串路径
```

---

> **下一步**：用 Claude Code 打开这个文件，逐节问它"请给我 3 个代码例子演示第 X 节的内容"，边跑边改，比光看快 5 倍。
