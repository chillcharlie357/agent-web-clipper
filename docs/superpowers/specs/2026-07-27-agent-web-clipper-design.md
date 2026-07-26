# Agent Web Clipper Design

## Goal

Deliver an agent-callable CLI and bundled Codex skill that turn the widest practical range of web pages into durable Markdown. The implementation must cover ordinary HTML quickly and also handle JavaScript-rendered, anti-bot, authenticated, and lazy-image pages through a real browser.

## Chosen approach

Use a hybrid acquisition pipeline around the MIT-licensed Defuddle extraction engine used by Obsidian Web Clipper:

1. Try an HTTP request with realistic browser headers.
2. Extract Markdown and metadata with Defuddle.
3. In `auto` mode, classify HTTP failures, challenge pages, and implausibly short output as weak.
4. Retry weak pages in Chromium through Playwright.
5. In browser mode, support either a fresh/persistent profile or CDP attachment to a browser the user already authenticated.
6. Scroll the page, promote common lazy-loading attributes, wait for image decoding, serialize the hydrated DOM, and run the same Defuddle extraction pipeline.

This preserves Obsidian-grade content handling while keeping browser acquisition independent and testable. Forking the complete browser extension was rejected because extension UI, browser storage, and Obsidian handoff logic do not serve a CLI. HTTP-only extraction was rejected because it cannot meet the explicit anti-bot and lazy-loading requirements.

## CLI contract

The package exposes `webclip` and `agent-web-clipper` binaries:

```text
webclip <url> [--strategy auto|http|browser] [--output path]
        [--json] [--no-frontmatter] [--timeout milliseconds]
        [--min-content-length characters] [--user-agent value]
        [--headed] [--browser chrome|chromium|msedge]
        [--profile directory] [--cdp-url url]
        [--wait-for selector] [--wait-ms milliseconds]
        [--max-scrolls count] [--no-scroll] [--debug]
```

Markdown with YAML frontmatter is the default. `--json` returns structured metadata, acquisition information, warnings, and Markdown content. `--output` writes atomically to a user-selected path; otherwise output goes to stdout. Diagnostics go to stderr so stdout remains machine-readable.

## Components

- `src/http.ts`: fetch HTML with redirects, timeout, language, and a realistic user agent.
- `src/browser.ts`: launch/attach Chromium, hydrate lazy content, and return final HTML.
- `src/lazy-images.ts`: a serializable browser function for lazy attributes and bounded incremental scrolling.
- `src/extract.ts`: parse a DOM with Defuddle and normalize its result.
- `src/quality.ts`: detect challenges and weak content without coupling policy to acquisition.
- `src/clip.ts`: orchestrate `http`, `browser`, and `auto` strategies and preserve fallback diagnostics.
- `src/output.ts`: deterministic YAML/JSON rendering and atomic file output.
- `src/cli.ts`: validate command-line input, invoke clipping, and map errors to exit codes.

Each acquisition adapter returns the same `{ html, finalUrl, strategy }` shape. Extraction receives only HTML and a final URL. This makes acquisition, quality policy, and conversion independently replaceable.

## Browser and authentication behavior

The normal browser fallback launches the requested installed Chromium channel. `--headed` exposes the window for interactive challenges. `--profile` uses a dedicated persistent user-data directory so sessions can survive between clips. The CLI refuses to imply that a normal browser's locked primary profile is safe to share.

`--cdp-url` attaches to an already-running Chromium instance started with remote debugging. This is the most reliable route for pages already open behind login or anti-bot checks. The CLI creates a new page in the attached default context and never deletes profile data.

Lazy loading is bounded by `--max-scrolls`. Each pass promotes `data-src`, `data-original`, `data-lazy-src`, `data-actualsrc`, `data-url`, `data-original-src`, `data-srcset`, and `<source>` equivalents, sets `loading=eager`, scrolls incrementally, and waits briefly. It stops after the document height is stable for multiple passes, returns to the top, and waits a bounded time for images to decode.

## Failure policy

- Invalid or non-HTTP(S) URLs fail before network access.
- HTTP 401, 403, 407, 429, and 5xx responses are browser-fallback candidates in `auto` mode.
- HTML containing common browser-verification/challenge signals is weak even when status is 200.
- Extracted Markdown shorter than `--min-content-length` is weak. Users can set the threshold to `0` for intentionally short pages.
- `http` and `browser` strategies never silently switch.
- If both attempts fail, the error preserves a concise reason for each attempt and actionable browser-profile/CDP guidance.
- The browser/context/page is closed in `finally`; an attached external browser is disconnected, not terminated.

## Security and privacy

Remote HTML is treated as untrusted. Server-side DOM parsing does not execute scripts. Browser execution is an explicit acquisition strategy and uses Playwright isolation. Defuddle third-party API fallbacks are disabled by default, so page content is not sent to unrelated extraction services. Debug output excludes cookies, storage, and profile contents. The skill instructs agents to use authenticated profiles only with user authorization.

## Agent skill

`skills/web-clipper/SKILL.md` triggers when an agent must capture, archive, or convert a URL to Markdown. It provides a deterministic escalation sequence: auto mode, then headed persistent browser, then authorized CDP attachment. A short reference explains browser startup and common failures. `agents/openai.yaml` supplies the Codex UI metadata. The skill invokes the released CLI and contains no duplicate extractor implementation.

## Validation and delivery

Unit tests cover URL validation, challenge/quality classification, frontmatter rendering, and lazy-image promotion. Integration tests use a local HTTP server to prove HTTP extraction and an injected browser adapter to prove fallback without external flakiness. CLI tests verify stdout, JSON, files, and failure exit codes. A real-site smoke test covers a normal article and a browser-rendered local fixture with lazy images.

CI runs type checking, linting, tests, build, and package validation. GitHub hosts the public source. Release `v0.1.0` attaches an installable npm tarball and a zipped agent skill.
