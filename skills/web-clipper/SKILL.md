---
name: web-clipper
description: Capture, clip, archive, or convert a web page URL to durable Markdown with metadata and images. Use for ordinary articles and for JavaScript-rendered, anti-bot, authenticated, login-gated, or lazy-loaded pages that may require a real Chromium session.
---

# Web Clipper

Convert a URL to clean Markdown through HTTP first, then escalate to a browser only when page behavior requires it.

## Capture a page

1. Confirm the target URL and output path. Preserve an existing file unless the user authorized replacement.
2. Choose the least persistent command that fits the environment:

   - Use `webclip` when it is already installed and available on `PATH`.
   - For normal one-off use when `webclip` is missing, run the latest stable release with `npx` after obtaining any approval required for downloading and executing the package:

     ```bash
     npx --yes --package=https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/agent-web-clipper-latest.tgz webclip "<url>" --output "<path>.md"
     ```

   - When explicitly developing this source checkout after `npm run build`, use `node dist/cli.js` in place of `webclip`. Do not choose the source-checkout command merely because this skill was loaded from the repository.
   - Install globally only after the user explicitly requests or approves it:

     ```bash
     npm install --global https://github.com/chillcharlie357/agent-web-clipper/releases/latest/download/agent-web-clipper-latest.tgz
     ```

3. Run automatic acquisition. The remaining examples use `webclip`; prepend the Latest `npx --yes --package=...` form above when using the one-off release command:

   ```bash
   webclip "<url>" --output "<path>.md"
   ```

4. Verify that the file is nonempty, its `source` frontmatter is correct, and expected text and images are present. Report warnings because they explain whether HTTP failed and a browser was used.

Do not replace a successful auto result with browser output merely because browser mode is available.

## Escalate difficult pages

Read [references/browser-access.md](references/browser-access.md) before accessing an authenticated page or starting a browser with remote debugging.

Use a visible, dedicated persistent profile when the page needs login, consent, or a human challenge:

```bash
webclip "<url>" --strategy browser --headed --profile "<dedicated-profile-directory>" --wait-for "<authenticated-content-selector>" --timeout 120000 --output "<path>.md"
```

Add `--wait-for "<css-selector>"` when meaningful content has a stable selector, or a small `--wait-ms` when the site renders after navigation. The browser scrolls incrementally and promotes common lazy-image attributes by default.

Attach to a Chromium session that the user already authorized and started with remote debugging when its authenticated state is required:

```bash
webclip "<url>" --strategy browser --cdp-url "http://127.0.0.1:9222" --output "<path>.md"
```

Never access a browser profile, authenticated session, or non-loopback CDP endpoint without the user's authorization. Never print, copy, or inspect cookies or storage to make clipping work.

Only clip a URL the user supplied or approved. If the destination or a redirect targets a loopback or private network address, confirm that internal access is intentional. The CLI permits intranet clipping by design; never use it to scan internal services.

## Handle edge cases

- For an intentionally short page, retry with `--min-content-length 0`; do not lower the threshold only to accept a challenge or login page.
- For a page where scrolling changes content destructively, use `--no-scroll` and wait for a content selector.
- For a specific installed browser, use `--browser chrome` or `--browser msedge`. Attach to another authorized Chromium build with loopback `--cdp-url`.
- For metadata inspection or downstream automation, emit structured output:

  ```bash
  webclip "<url>" --json --output "<path>.json"
  ```

- For extraction diagnosis, combine `--json --debug`; keep diagnostics out of the final Markdown.
- If both strategies fail, preserve both reported causes and give the user the smallest next action: interact in a headed profile, attach an authorized session, adjust a wait condition, or provide saved HTML.

## Validate the result

Check the artifact, not only the exit code:

- Confirm the title, source URL, main text, code blocks, tables, and important images. A frontmatter `image` can represent the page cover; verify body images separately when the article contains them.
- Confirm image links are real URLs rather than placeholders or one-pixel data images.
- Confirm navigation, cookie banners, and challenge text are absent.
- Keep the remote image URLs unless the user separately asks to download assets.
- State the output location, final acquisition strategy, warnings, and any remaining limitation.
