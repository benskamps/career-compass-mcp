# Career Compass as a Claude artifact

One HTML page that runs Career Compass inside claude.ai, with no install.

- The real MCP tool handlers from `src/` are bundled with esbuild and run in the
  page over the MCP SDK's in-memory transport. Storage, visit state and Node
  built-ins are swapped for browser shims in `src/shims/`.
- The real skills from `plugin/skills/` (full-only spans stripped, as in the
  directory bundle) are sent to Claude as its instructions, through the
  artifact `sample` capability.
- Data is kept per user in the artifact's database (`db` + `user`), with a
  localStorage fallback.
- `src/app-text.ts` rewrites the few tool sentences that describe a local
  install (YAML files, `.bak`, `check_setup`) for the app.

Build: `npm run build:artifact` writes `artifact/dist/index.html` (ignored by
git). Publish that file to the artifact. esbuild comes in through tsx.
After building, run `node artifact/check-browser.mjs` with Playwright Chromium installed,
or set `PLAYWRIGHT_CHANNEL=msedge` to use Microsoft Edge. The browser check uses
a stubbed Claude response and blocks HTTP requests.

What differs from the plugin: no web search (find and company research give
searches to run), no local repos, dashboard or file paths, mail and calendar
only through the viewer's connected Gmail, Google Calendar or Microsoft 365,
calendar reminders as an .ics download, and the morning briefing is the Today
tab.
