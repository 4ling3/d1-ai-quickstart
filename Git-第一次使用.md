# Git 第一次使用（小白版）

> 目标：今天结束前做到「本地有 1 条提交记录，远程仓库能看到它」。
> 这台机器已装 Git 2.55.0（WorkBuddy 自带的便携版），但**它没加进 Windows PATH**——所以你自己开的 cmd 敲 `git` 会报「不是内部或外部命令」。解决办法见下一节。

---

## 二点五、报错「'git' 不是内部或外部命令」怎么办

**原因**：Git 装了，但 Windows 的 PATH 里没有它。cmd 不知道去哪里找 `git.exe`。这不是没装，也不用重装。

### 现在就能用的办法：全路径调用

在 cmd 里先设一个变量，以后用 `%GIT%` 代替 `git`：

```bat
set GIT="C:\Users\x\AppData\Local\Programs\WorkBuddy\versions\5.12.3\resources\vendor\PortableGit\mingw64\bin\git.exe"
%GIT% --version
```

看到 `git version 2.55.0.windows.3` 就通了。后面所有 `git xxx` 都改写成 `%GIT% xxx`。

⚠️ `set` 只在当前 cmd 窗口有效；关掉窗口重开，要重新敲一次那行 `set GIT=...`。

### 一劳永逸的办法：装正式 Git（推荐，5 分钟）

1. 打开 <https://git-scm.com/download/win>，下载 Windows 版安装包；
2. 双击安装，**一路点 Next 即可**——关键是别改「Adjusting your PATH environment」那一步的默认选项（保持 `Git from the command line and also from 3rd-party software`）；
3. 装完**关掉旧的 cmd，重新开一个**，直接敲 `git --version`，能看到版本号就成了。

之后本文所有命令里的 `%GIT%` 都可以换回 `git`。正式版不依赖 WorkBuddy 的版本号，升级软件也不会失效，长期学习建议走这条。

---

## 一、先建立直觉：Git 是什么

**类比：写报告的游戏存档。**

你在电脑上改文件，就像在玩游戏。Git 让你在关键节点「存个档」——改坏了能读档回去，也知道每一版改了什么。

| 名词 | 是什么 | 类比 |
| --- | --- | --- |
| Git | 装在你电脑上的存档工具，免费、离线可用 | 游戏机里的存档系统 |
| GitHub | 把存档放到网上的网站，别人能看到、能备份 | 云存档 + 展示柜 |
| commit | 一个存档点 | 按了一次存档键 |
| push | 把本地存档上传到 GitHub | 上传云存档 |

**Git 和 GitHub 不是一回事**：没有 GitHub 账号也能用 Git 在本地存档；GitHub 只是「远程展示柜」。

---

## 二、四个区域（记住这张图就够了）

```
工作区（你正在改的文件）
   │  git add —— 挑出这次要存档的文件
   ▼
暂存区（等着的改动）
   │  git commit —— 正式存一个档
   ▼
本地仓库（你电脑上的存档记录）
   │  git push —— 上传到网上
   ▼
GitHub 远程仓库（别人能看到）
```

每天的两分钟动作就是这三步：`add → commit → push`。

---

## 三、今天的操作（按顺序敲，每步都看输出）

> 下面命令默认用 `git`。如果你的 cmd 报「不是内部或外部命令」，先按「二点五」设好 `%GIT%`，然后把下面每一条 `git xxx` 改写成 `%GIT% xxx`（其余一字不改）。装了正式 Git 的话直接用 `git` 即可。

### 第 0 步：告诉 Git 你是谁（只做一次）

```bash
git config --global user.name "凌庆"
git config --global user.email "你的邮箱@example.com"
```

不配这个，第一次 commit 会报 `Author identity unknown`。邮箱填你 GitHub 用的邮箱最省事。

### 第 1 步：把文件夹变成 Git 仓库

先进入目录（cmd 写法）：

```bash
cd /d "C:\Users\x\WorkBuddy\2026-12-04-13-50-29\D1-AI快速上手"
```

（Git Bash 写法：`cd "C:/Users/x/WorkBuddy/2026-12-04-13-50-29/D1-AI快速上手"`）

然后：

```bash
git init
```

应该看到 `Initialized empty Git repository in .../D1-AI快速上手/.git/`。
`.git` 是隐藏文件夹，Git 的全部记录都在里面——**别删它**。

### 第 2 步：看看现在有什么

```bash
git status
```

会列出一堆红色文件（Untracked）。**重点确认列表里没有 `.env`**——它在 `.gitignore` 里，应该被自动忽略。如果看到了 `.env`，立刻停手，先检查 `.gitignore`。

### 第 3 步：挑文件放进暂存区

```bash
git add .gitignore 00-python-basics.py 00b-wordfreq-explained.py 07-python-llm.py 08-multi-turn.mjs d2-config.json D2-Git清单.md 小白一步步.md
```

不用一个个背，图省事也可以 `git add .`（添加当前目录所有文件），但因为 `.env` 已被忽略，两种写法都安全。

### 第 4 步：再 status 确认一次

```bash
git status
```

这次文件应该变成绿色（Changes to be committed）。再次确认没有 `.env`。

### 第 5 步：存档（commit）

```bash
git commit -m "feat: d2 multi-turn and python basics"
```

看到 `[main (root-commit) xxxxxxx] feat: d2 multi-turn and python basics` 就成功了。

`-m` 后面是**提交信息**：写「做了什么」，用 `feat:` / `fix:` / `docs:` 前缀，不要写 `update`。面试官翻提交记录时，这是最直接的工程习惯证据。

### 第 6 步：看存档记录

```bash
git log --oneline
```

能看到刚才那条提交，说明本地存档完成。**到这里今天的核心目标已经达成**——后面的 push 需要 GitHub 账号，分两种情况。

---

## 四、连接 GitHub（有账号再往下做）

### 情况 A：还没有 GitHub 账号

1. 打开 <https://github.com/signup>，用邮箱注册（免费）；
2. 验证邮箱后登录。

### 情况 B：建一个远程仓库

1. 点右上角 `+` → `New repository`；
2. Repository name 填 `d1-ai-quickstart`（全英文、无空格）；
3. **不要**勾选 "Add a README file"——本地已经有文件了，勾了会冲突；
4. 点 `Create repository`；
5. 页面上会显示一段 HTTPS 地址，类似 `https://github.com/你的用户名/d1-ai-quickstart.git`，复制它。

### 情况 C：推送上去

把地址换成你自己的：

```bash
git remote add origin https://github.com/你的用户名/d1-ai-quickstart.git
git branch -M main
git push -u origin main
```

第一次 push 会弹登录窗口。注意：**GitHub 从 2021 年起不接受账号密码**，要用 Personal Access Token（个人访问令牌）：

1. GitHub → 右上角头像 → `Settings` → 最底部 `Developer settings`；
2. `Personal access tokens` → `Tokens (classic)` → `Generate new token`；
3. Note 填 `local-git`，Expiration 选 90 天，勾选 `repo` 这一项；
4. 点 `Generate token`，**完整复制那串 `ghp_` 开头的字符**（只显示一次）；
5. push 时用户名填 GitHub 用户名，密码栏粘贴这串 token。

推完后刷新 GitHub 仓库页面，能看到文件就成功了。

---

## 五、常见报错对照表

| 报错 | 原因 | 怎么办 |
| --- | --- | --- |
| `fatal: not a git repository` | 没 cd 到正确目录，或没 `git init` | 用 `pwd` / `cd` 确认当前目录，再 `git init` |
| `Author identity unknown` | 没配 user.name / user.email | 做第 0 步 |
| `.env` 出现在待提交列表 | `.gitignore` 没生效 | 检查 `.gitignore` 里是否有一行 `.env`，别写成 `.env.txt` |
| `Authentication failed` | 用了账号密码 | 改用 Personal Access Token（上面情况 C） |
| `fatal: remote origin already exists` | 重复添加远程地址 | 用 `git remote set-url origin 新地址` 替换 |
| `! [rejected] main -> main` | 远程仓库里有本地没有的文件 | 建仓库时别勾 README；真遇到就先 `git pull --rebase` |
| `nothing to commit, working tree clean` | 没有新改动可存 | 正常，说明都提交过了 |

---

## 六、从今天起每天两分钟

```bash
git add .
git commit -m "feat: 今天做了什么"
git push
```

提交信息按类型选：`feat:` 新功能、`fix:` 修 bug、`docs:` 改文档。42 天连续提交记录从今天开始，这条链断一天就补不回来。

---

## 七、面试怎么讲这段

> 「我用 Git 做版本管理，每天一次 commit，提交信息用 feat/fix/docs 前缀。密钥从第一天就写进 `.gitignore`，避免泄露。分支和 PR 在 D9 练，会走完一次完整的 feature 分支 → PR → 解决冲突 → 合并。」

这段不需要背——你今天做完这一步，就是真实经历。
