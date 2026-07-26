# Agent Web Clipper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and release a hybrid HTTP/browser CLI plus an installable agent skill that captures web pages as Markdown.

**Architecture:** Keep acquisition, quality classification, Defuddle extraction, rendering, and CLI parsing as separate TypeScript modules. `auto` first uses HTTP, then falls back to Playwright after an acquisition error, challenge signal, or weak extraction; both paths feed one extraction engine.

**Tech Stack:** Node.js 20+, TypeScript, Defuddle, LinkeDOM, Playwright Core, Commander, YAML, Vitest, tsup, ESLint, GitHub Actions.

---

### Task 1: Package contract and quality policy

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/types.ts`
- Create: `tests/quality.test.ts`
- Create: `src/quality.ts`

- [ ] Write tests that classify empty output, short output, and challenge HTML as weak while accepting a normal article over the configured threshold.
- [ ] Run `npm test -- tests/quality.test.ts` and verify it fails because `src/quality.ts` does not exist.
- [ ] Define shared acquisition, extraction, clip-result, option, and dependency-injection types in `src/types.ts`.
- [ ] Implement `assessExtraction(markdown, html, minLength)` with explicit challenge patterns and a plain-text length calculation.
- [ ] Run `npm test -- tests/quality.test.ts` and verify all quality tests pass.

### Task 2: Defuddle extraction

**Files:**
- Create: `tests/extract.test.ts`
- Create: `src/extract.ts`

- [ ] Write fixture-based tests for title, author, absolute links, Markdown headings, code blocks, images, and disabled third-party fallbacks.
- [ ] Run `npm test -- tests/extract.test.ts` and verify it fails because `extractHtml` is missing.
- [ ] Implement `extractHtml(html, url)` with LinkeDOM and `Defuddle(document, url, { markdown: true, useAsync: false })`.
- [ ] Normalize optional Defuddle fields without dropping its schema.org metadata.
- [ ] Run `npm test -- tests/extract.test.ts` and verify the extraction tests pass.

### Task 3: HTTP acquisition and auto fallback

**Files:**
- Create: `tests/http.test.ts`
- Create: `tests/clip.test.ts`
- Create: `src/http.ts`
- Create: `src/clip.ts`
- Modify: `src/types.ts`

- [ ] Write local-server tests for redirects, content type, timeout, browser headers, and retryable status errors.
- [ ] Write orchestration tests proving that `http` and `browser` stay explicit and `auto` falls back only after a weak/error HTTP attempt.
- [ ] Run `npm test -- tests/http.test.ts tests/clip.test.ts` and verify missing implementations fail.
- [ ] Implement abortable HTTP acquisition with bounded response size and typed errors.
- [ ] Implement dependency-injected `clipUrl` orchestration that preserves warnings from the failed or weak first attempt.
- [ ] Run both test files and verify they pass.

### Task 4: Browser acquisition and lazy content

**Files:**
- Create: `tests/lazy-images.test.ts`
- Create: `tests/browser.test.ts`
- Create: `src/lazy-images.ts`
- Create: `src/browser.ts`
- Modify: `src/types.ts`

- [ ] Write DOM tests for promotion of common image/source lazy attributes and browser lifecycle tests with a fake Playwright adapter.
- [ ] Run `npm test -- tests/lazy-images.test.ts tests/browser.test.ts` and verify missing implementations fail.
- [ ] Implement a serializable `hydrateLazyContent` browser function with bounded scrolling, stable-height termination, and image decode waiting.
- [ ] Implement launch, persistent-context, and CDP-attachment flows with guaranteed cleanup and actionable errors.
- [ ] Run both test files and verify they pass.

### Task 5: Output and CLI

**Files:**
- Create: `tests/output.test.ts`
- Create: `tests/cli.test.ts`
- Create: `src/output.ts`
- Create: `src/cli.ts`
- Modify: `package.json`

- [ ] Write tests for deterministic frontmatter, JSON mode, clean stdout, atomic file writes, option validation, and nonzero failure exits.
- [ ] Run `npm test -- tests/output.test.ts tests/cli.test.ts` and verify missing implementations fail.
- [ ] Implement rendering with stable frontmatter keys and ISO timestamps supplied through an injectable clock.
- [ ] Implement Commander options, stderr diagnostics, output writing, and an exported `run(argv, dependencies)` entry point.
- [ ] Map both package binaries to the bundled executable and run the focused tests until they pass.

### Task 6: Skill, documentation, and automation

**Files:**
- Create: `skills/web-clipper/SKILL.md`
- Create: `skills/web-clipper/agents/openai.yaml`
- Create: `skills/web-clipper/references/browser-access.md`
- Create: `README.md`
- Create: `LICENSE`
- Create: `.gitignore`
- Create: `.github/workflows/ci.yml`
- Create: `tests/skill.test.ts`

- [ ] Initialize `skills/web-clipper` with the official skill-creator script and replace every generated placeholder.
- [ ] Write a contract test that validates frontmatter, agent metadata, referenced files, and documented CLI flags.
- [ ] Run `npm test -- tests/skill.test.ts` and verify it initially fails.
- [ ] Write the concise agent escalation workflow and browser-access reference, then validate with `quick_validate.py`.
- [ ] Document installation, agent installation, examples, privacy, browser/CDP setup, limitations, and troubleshooting.
- [ ] Add CI for `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm pack --dry-run`.

### Task 7: Verification and GitHub release

**Files:**
- Create: `tests/fixtures/lazy-page.html`
- Create: `scripts/smoke.mjs`
- Modify: `package.json`

- [ ] Add a browser-rendered local fixture and a smoke script that checks lazy-image Markdown after browser acquisition.
- [ ] Run focused tests, then `npm run verify` for lint, type checking, all tests, build, package contents, and skill validation.
- [ ] Run the built CLI against one stable public article in HTTP mode and the local lazy fixture in browser mode.
- [ ] Initialize git, commit coherent milestones, create a public `agent-web-clipper` repository, and push the issue-key branch.
- [ ] Create a pull request whose body contains `Closes WOR-11`, merge it after local verification, and tag `v0.1.0`.
- [ ] Attach the `npm pack` tarball and `web-clipper-skill-v0.1.0.zip` to the GitHub release.
- [ ] Take one non-blocking linked-PR/CI snapshot and record the repository, release, install command, and validation evidence in the final issue comment.
