# Agent Web Clipper

[English](README.md) | [简体中文](README-CN.md)

面向 Agent 的网页转 Markdown 工具，优先使用快速 HTTP 抓取，并在需要时自动回退到真实浏览器。

本工具基于 [Defuddle](https://github.com/kepano/defuddle) 构建。Defuddle 是官方 [Obsidian Web Clipper](https://github.com/obsidianmd/obsidian-clipper) 使用的 MIT 许可内容提取引擎。本项目进一步补充了 Agent 在浏览器扩展之外所需的网页获取能力：反爬回退、认证会话、受限滚动、懒加载图片补全、确定性文件输出、JSON 输出，以及配套的 Codex Skill。

## 安装

需要 Node.js 20.19 或更高版本。

无需全局安装，可直接通过 `npx` 运行最新稳定版 Release：

```bash
npx --yes --package=https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/agent-web-clipper-latest.tgz webclip "https://example.com/article" --output article.md
```

安装最新稳定版 GitHub Release：

```bash
npm install --global https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/agent-web-clipper-latest.tgz
```

也可以从源码安装：

```bash
git clone https://github.com/chillcharlie357/agent-web-clipper.git
cd agent-web-clipper
npm ci
npm run build
npm install --global .
```

安装包同时提供 `webclip` 和 `agent-web-clipper` 两个命令。

## 快速开始

生成带 YAML frontmatter 的 Markdown：

```bash
webclip "https://example.com/article" --output article.md
```

输出结构化 JSON：

```bash
webclip "https://example.com/article" --json
```

强制使用直接 HTTP 获取，并且永不启动浏览器：

```bash
webclip "https://example.com/article" --strategy http --output article.md
```

自动模式会优先尝试 HTTP；仅当响应失败、页面包含挑战验证，或提取结果短得不合理时，才会启动已安装的 Chrome 浏览器。

| 策略 | 行为 | 适用场景 |
| --- | --- | --- |
| `auto` | 先尝试 HTTP，需要时回退到浏览器 | 默认用法 |
| `http` | 从不启动浏览器 | 服务端渲染的公开页面 |
| `browser` | 始终使用 Chromium 内核渲染 | JavaScript、登录、反爬、懒加载内容 |

## 困难页面与认证页面

遇到登录或交互式检查时，使用可见浏览器和专用 profile：

```bash
webclip "https://example.com/private" \
  --strategy browser \
  --headed \
  --profile .webclip-profile \
  --wait-for article \
  --output private.md
```

如果用户已经启动了带远程调试功能的浏览器，可通过回环地址连接：

```bash
webclip "https://example.com/private" \
  --strategy browser \
  --cdp-url http://127.0.0.1:9222 \
  --output private.md
```

各平台的回环远程调试启动命令和认证会话流程，请参阅[浏览器访问说明](skills/web-clipper/references/browser-access.md)。

不要将 `--profile` 指向正在使用的主浏览器 profile；请使用专用目录。不要将 CDP 端点暴露到回环地址之外。

对于会拒绝直接请求的微信公众号文章，可使用 headed profile，并等待文章容器出现：

```bash
webclip "<wechat-url>" \
  --strategy browser \
  --headed \
  --profile .webclip-wechat \
  --wait-for '#js_content' \
  --output wechat.md
```

浏览器路径会逐步滚动页面，补全常见的 `data-src` 和 `data-srcset` 属性，等待图片解码，然后从完成懒加载的 DOM 中提取内容。

## 常用选项

```text
--strategy auto|http|browser
--output <path>
--json
--no-frontmatter
--timeout <milliseconds>
--min-content-length <characters>
--language <BCP-47-code>
--headed
--browser chrome|msedge
--profile <directory>
--cdp-url <url>
--wait-for <css-selector>
--wait-ms <milliseconds>
--max-scrolls <count>
--no-scroll
--debug
```

运行 `webclip --help` 可查看完整命令说明。

`--browser` 可选择已安装的 Google Chrome 或 Microsoft Edge。如需使用其他 Chromium 构建，请在回环地址上启用远程调试，再按上面的示例通过 `--cdp-url` 连接。

## 安装 Agent Skill

下载 [`web-clipper-skill-latest.zip`](https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/web-clipper-skill-latest.zip)，然后将其中的 `web-clipper` 文件夹解压到 `$CODEX_HOME/skills/web-clipper`（默认路径：`~/.codex/skills/web-clipper`）。该 Skill 会在下一轮 Codex 对话中生效，并指导 Agent 判断何时继续使用 HTTP、何时切换到 headed profile、如何连接用户授权的浏览器会话，以及如何验证生成的 Markdown。

源码仓库和 npm 压缩包的 `skills/web-clipper` 路径中也包含该 Skill。

## 输出

Markdown frontmatter 可包含页面标题、作者、最终来源 URL、发布日期、站点、描述、图片、语言、抓取时间，以及实际使用的获取策略。Markdown 会保留 Defuddle 支持的代码块、表格、数学公式、脚注、callout、链接和远程图片。

JSON 模式还会输出字数、schema.org 数据、meta 标签、警告和正文。工具不会输出抓取到的原始 HTML、Cookie、浏览器存储或 profile 数据。

## 隐私与限制

- 已禁用 Defuddle 的第三方 API 回退；抓取到的 HTML 不会发送给辅助提取服务。
- 浏览器模式会像普通浏览器一样执行目标网站的 JavaScript。
- 工具每次只创建一个页面并提取其主要内容，不会进行无边界爬取。
- 远程图片会保留为远程 URL。首个版本有意不提供资源下载功能。
- 付费墙、CAPTCHA、登录、robots 规则、服务条款、版权和访问授权仍然适用。仅在拥有权限时使用本工具。
- 网站布局可能变化。遇到困难页面时，可使用 `--wait-for`、专用认证 profile 和 `--json --debug` 进行诊断。

## 开发

```bash
npm ci
npm run verify
```

`npm run verify` 会运行 lint、严格类型检查、行为与契约测试套件、生产构建和安装包内容校验。设计与实现计划位于 `docs/superpowers`。

## 许可证

本项目采用 MIT 许可证。Defuddle 作为依赖以 MIT 许可证分发；Playwright 使用 Apache-2.0 许可证。
