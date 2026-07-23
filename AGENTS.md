# Project agent memory

This file is the project's committed home for project-intrinsic agent knowledge: build, test, release, architecture, and sharp-edge notes that should travel with the code.

- Add durable project-specific notes here as they are discovered through real work.

## Build & quality gates

- `npm run build` = `tsc -noEmit -skipLibCheck` (type gate) **then** esbuild → `main.js` (CJS, entry `src/main.ts`). Both must pass clean.
- `npm run check-i18n` is a **hard** gate (fails the script on error): every `t("key")` call and every key in any `registerDefaults({...})` block must exist in **all four** locale files (`locales/{en,ko,ja,zh}.json`), and the four files must have identical key sets. New UI strings → add the key in all four files. Stale keys are warnings only.
- `npm run dev` = esbuild watch (no type check).

## i18n conventions

- Resolution: `t(key)` looks up current locale → `en` → inline `EN_DEFAULTS` (registered per-module via `i18n.registerDefaults`) → raw key. Keys are namespaced by feature (`notice.*`, `file.*`, `settings.*`, `quickParse.*`, …).
- The check-i18n script treats keys referenced via `` `prefix.${var}` `` template literals as dynamic — any locale key starting with such a prefix (`file.label.*`, `log.mode*`) is considered used.

## Public `api` contract (v0.6.0+)

`app.plugins.plugins['jira-weaver'].api` is the **versioned, frozen** programmatic surface for other plugins (the YaPi integration seam). Type: `JiraWeaverApi` in `src/types.ts`; `apiVersion` is `JIRA_WEAVER_API_VERSION`.
- External consumers MUST guard on `api.apiVersion` before calling (graceful degradation).
- `api.getConnectionConfig()` never returns the raw token (masked `hasToken` only).
- `api.parseIssues()` is self-contained (builds its own FileManager keyMap) so it is safe to call while a scheduled sync is running; it reuses the same jiraClient/fieldResolver/markdownBuilder/fileManager path as the scheduler, so memo protection (`<!-- jira-weaver:end -->`) is identical. Single-page only; `truncated` signals `maxResults` cut.
- `QuickParseModal` (`src/quickParseModal.ts`) is the human-facing wrapper over `api.parseIssues`, opened via the `jira-weaver:quick-parse` command; it detects bare key / JQL / browse-URL input shapes.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
