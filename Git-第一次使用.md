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

> 三档标注：**【理解】**看懂每步在改什么；**【动手】**必须亲手装一遍并验证；**【练习】**脱稿说出四个关键步骤选了什么、为什么。

#### 第 0 步：下载安装包（官网 0KB 就走国内镜像）

- 官网：<https://git-scm.com/download/win>，点 Windows 版自动下载 64 位安装包。
- **国内镜像**（官网只有几 KB / 0KB 时用）：<https://npmmirror.com/mirrors/git-for-windows/>，进最新版本号目录，下载 `Git-x.xx.x-64-bit.exe`。
- 下载完看一眼文件大小：**约 60 MB**。如果是 0 KB 或几 KB，就是没下完整，换镜像重下，别双击。

#### 第 1 步：双击运行，UAC 弹窗点「是」

出现安装向导后，下面每一屏都点 `Next`，**只有四处要看一眼**：

| 步骤屏 | 怎么选 | 为什么 |
| --- | --- | --- |
| **Choosing the default editor**（选编辑器） | 下拉改成 **Use Visual Studio Code as Git's default editor** | 默认 Vim 新手进去出不来；写 commit 信息会卡住 |
| **Adjusting the name of the initial branch**（初始分支名） | 勾 **Override the default branch name for new repositories**，框里填 `main` | 和 GitHub 默认分支一致，后面不用 `git branch -M main` |
| **Adjusting your PATH environment**（PATH，最关键） | 保持默认中间项 **Git from the command line and also from 3rd-party software** | 这样 cmd / PowerShell / VS Code 里都能直接敲 `git`；选第一项 Only from Git Bash 就还会报「不是内部或外部命令」 |
| **Configuring Git Credential Manager**（凭据管理） | 保持默认 **Git Credential Manager**，Next | push 时弹浏览器登录（选 **Browser / Sign in with your browser**），不要选 Device code；之后就能用浏览器登录代替手贴 token |

其余屏幕一律默认 Next：

- Select Components：默认即可，想省事可勾 `Add a Git Bash Profile to Windows Terminal`；
- SSH executable：默认 `Use bundled OpenSSH`；HTTPS transport：默认 `Use the OpenSSL library`；
- Line ending conversions：默认第一项 `Checkout Windows-style, commit Unix-style`（Windows 写 CRLF、提交转 LF，跨平台不炸）；
- Terminal emulator：默认 `MinTTY`；Extra options / Experimental：默认，别勾实验项。

最后一屏点 **Install**，等进度条走完，再点 **Finish**。

#### 第 2 步：验证（必须重开终端）

**关掉旧的 PowerShell / cmd，重新开一个**——PATH 是进程启动时读取的，旧窗口不知道新装的 Git。然后：

```powershell
git --version
```

看到 `git version 2.xx.x.windows.1` 就成了。

#### 第 3 步：如果还报「无法识别 git」

按顺序排查：① 是不是没重开终端；② 重装时 PATH 那步是不是选成了 `Only from Git Bash`；③ 重启电脑让环境变量彻底刷新；④ 临时救急继续用上面的 `%GIT%` 全路径写法。

装好之后，本文所有 `%GIT%` 都可以换回 `git`。正式版不依赖 WorkBuddy 的版本号，升级软件也不会失效，长期学习建议走这条。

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
