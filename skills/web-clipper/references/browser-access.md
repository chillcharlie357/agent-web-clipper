# Browser access for difficult pages

Use browser access only when HTTP acquisition fails, returns a challenge, or misses rendered content.

## Choose the least privileged mode

1. Use normal auto mode for public pages.
2. Use `--strategy browser` for JavaScript or lazy content.
3. Add `--headed --profile <dedicated-directory>` when a human must log in or solve a challenge.
4. Use `--cdp-url http://127.0.0.1:9222` only for a user-authorized running browser whose session is required.

Do not point `--profile` at the primary profile directory of a browser that is already running. Chromium locks active profiles, and sharing a primary profile exposes unrelated browsing data. Create a dedicated clipper profile instead.

## Start an authorized CDP browser

Ask the user to close any process using the chosen dedicated profile. Bind remote debugging to loopback only.

macOS with Google Chrome:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --remote-debugging-address=127.0.0.1 \
  --remote-debugging-port=9222 \
  --user-data-dir="$PWD/.webclip-chrome-profile"
```

Linux with Google Chrome:

```bash
google-chrome \
  --remote-debugging-address=127.0.0.1 \
  --remote-debugging-port=9222 \
  --user-data-dir="$PWD/.webclip-chrome-profile"
```

Windows PowerShell with Google Chrome:

```powershell
& "$env:ProgramFiles\Google\Chrome\Application\chrome.exe" `
  --remote-debugging-address=127.0.0.1 `
  --remote-debugging-port=9222 `
  --user-data-dir="$PWD\.webclip-chrome-profile"
```

Let the user complete login, consent, or a challenge in that window. Then run:

```bash
webclip "<url>" --strategy browser \
  --cdp-url "http://127.0.0.1:9222" \
  --wait-for "article" \
  --output "<path>.md"
```

Closing `webclip` closes only the page it created and disconnects from the attached browser.

## Site-specific tactics

### WeChat public articles

Prefer auto mode first. If direct requests are blocked, use a headed dedicated profile. Wait for `#js_content` when present:

```bash
webclip "<wechat-url>" --strategy browser --headed \
  --profile "<dedicated-profile-directory>" \
  --wait-for "#js_content" --output "<path>.md"
```

The scroll pass promotes common WeChat `data-src` images before DOM serialization.

### Infinite feeds and virtualized pages

Set a meaningful `--wait-for` selector and lower `--max-scrolls` to bound capture. A clipper extracts the primary page content; it is not a crawler for an unbounded feed.

### Pages with delayed embeds

Use a small explicit wait, for example `--wait-ms 1500`. Prefer a selector over a time delay when the site exposes a stable content element.

## Troubleshoot

- `Chrome/Chromium could not be launched`: install the named browser, select another channel, or attach with CDP.
- `HTTP 403/429`: use headed browser mode; do not add aggressive retries.
- Content is a login/challenge page: authenticate interactively and retry with the authorized profile or CDP session.
- Content is too short: first verify that the main content rendered. Use `--min-content-length 0` only when the real page is intentionally short.
- Images are missing: keep scrolling enabled, increase `--max-scrolls`, and wait for the article container.
- A primary profile fails to open: stop using it; create a dedicated profile directory.
