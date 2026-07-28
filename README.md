# Agent Web Clipper

[English](README.md) | [简体中文](README-CN.md)

Agent-friendly web-to-Markdown clipping with a fast HTTP path and automatic real-browser fallback.

The tool builds on [Defuddle](https://github.com/kepano/defuddle), the MIT-licensed extraction engine created for the official [Obsidian Web Clipper](https://github.com/obsidianmd/obsidian-clipper). It adds acquisition behavior an agent needs outside a browser extension: anti-bot fallback, authenticated sessions, bounded scrolling, lazy-image hydration, deterministic files, JSON output, and a bundled Codex skill.

## Install

Node.js 20.19 or newer is required.

Run the latest stable release directly with `npx`, without a global install:

```bash
npx --yes --package=https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/agent-web-clipper-latest.tgz webclip "https://example.com/article" --output article.md
```

Install the latest stable GitHub release:

```bash
npm install --global https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/agent-web-clipper-latest.tgz
```

Or install from source:

```bash
git clone https://github.com/chillcharlie357/agent-web-clipper.git
cd agent-web-clipper
npm ci
npm run build
npm install --global .
```

The package exposes both `webclip` and `agent-web-clipper`.

## Quick start

Write Markdown with YAML frontmatter:

```bash
webclip "https://example.com/article" --output article.md
```

Print structured JSON:

```bash
webclip "https://example.com/article" --json
```

Force direct HTTP acquisition and never launch a browser:

```bash
webclip "https://example.com/article" --strategy http --output article.md
```

Automatic mode tries HTTP first and launches an installed Chrome browser only when the response fails, contains a challenge, or produces implausibly short content.

| Strategy | Behavior | Best for |
| --- | --- | --- |
| `auto` | HTTP, then browser when needed | Default use |
| `http` | Never launches a browser | Public server-rendered pages |
| `browser` | Always renders in Chromium | JavaScript, login, anti-bot, lazy content |

## Difficult and authenticated pages

Use a visible browser and a dedicated profile for login or interactive checks:

```bash
webclip "https://example.com/private" \
  --strategy browser \
  --headed \
  --profile .webclip-profile \
  --wait-for article \
  --output private.md
```

For a browser the user already started with remote debugging, attach over loopback:

```bash
webclip "https://example.com/private" \
  --strategy browser \
  --cdp-url http://127.0.0.1:9222 \
  --output private.md
```

See the [browser access reference](skills/web-clipper/references/browser-access.md) for platform-specific loopback remote-debugging commands and the authenticated-session workflow.

Do not point `--profile` at an active primary browser profile. Use a dedicated directory. Do not expose a CDP endpoint beyond loopback.

For WeChat public articles that reject direct requests, use a headed profile and wait for the article container:

```bash
webclip "<wechat-url>" \
  --strategy browser \
  --headed \
  --profile .webclip-wechat \
  --wait-for '#js_content' \
  --output wechat.md
```

The browser path scrolls incrementally, promotes common `data-src` and `data-srcset` attributes, waits for images to decode, and then extracts the hydrated DOM.

## Useful options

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

Run `webclip --help` for the complete command reference.

The `--browser` choices use installed Google Chrome or Microsoft Edge. To use a
different Chromium build, start it with remote debugging on loopback and attach
with `--cdp-url` as shown above.

## Install the agent skill

Download [`web-clipper-skill-latest.zip`](https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/web-clipper-skill-latest.zip) and extract its `web-clipper` folder to `$CODEX_HOME/skills/web-clipper` (default: `~/.codex/skills/web-clipper`). The skill becomes available on the next Codex turn. It teaches an agent when to stay on HTTP, when to use a headed profile, how to attach an authorized browser session, and how to validate the resulting Markdown.

The skill is also included at `skills/web-clipper` in the source repository and npm tarball.

## Output

Markdown frontmatter includes the page title, author, final source URL, publication date, site, description, image, language, clip timestamp, and actual acquisition strategy when available. Markdown retains code blocks, tables, math, footnotes, callouts, links, and remote images supported by Defuddle.

JSON mode adds word count, schema.org data, meta tags, warnings, and content. Acquired raw HTML, cookies, browser storage, and profile data are never emitted.

## Privacy and limitations

- Defuddle third-party API fallbacks are disabled; captured HTML is not sent to an auxiliary extraction service.
- Browser mode executes the target site's JavaScript, as a normal browser does.
- The tool creates one page and clips its main content. It is not an unbounded crawler.
- Remote images remain remote URLs. Downloading assets is intentionally outside the first release.
- Paywalls, CAPTCHAs, logins, robots policies, terms of service, copyright, and access authorization still apply. Use the tool only where you have permission.
- Site layouts change. Use `--wait-for`, a dedicated authenticated profile, and `--json --debug` to diagnose difficult pages.

## Development

```bash
npm ci
npm run verify
```

`npm run verify` runs linting, strict type checking, the behavior and contract test suite, the production bundle, and package-content validation. The design and implementation plan live under `docs/superpowers`.

## License

MIT. Defuddle is MIT-licensed and distributed as a dependency; Playwright is Apache-2.0 licensed.
