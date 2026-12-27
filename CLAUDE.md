# Career Compass

A published npm package and Claude plugin for job searching: a TypeScript MCP server (`src/`),
the plugin skills (`plugin/skills/`), a claude.ai page (`artifact/`) and small apps (`mini-apps/`).
`docs/architecture.md` explains the design and `docs/dev-pipeline.md` has the maintenance rules.

## Build and test

```bash
npm ci                    # Node 22 or newer
npm run build:mcp
npm run test:mcp          # about 30 seconds
npm run pack:guard        # what npm would publish; must not leak private files

cd dashboard && npm ci && npx vitest run   # only if you touched dashboard/ or shared src/
```

To try it without real data: `node build/bin/cli.js dashboard --sample`, or set
`CAREER_DATA_PATH=data/example`.

## When a test says something is stale

Many tests compare docs and generated files with the server. Regenerate; don't edit by hand:

- `manifest.json` tools: `npm run gen:manifest`
- Eval suites and mocks: `npm run eval:mocks && npm run eval:build`
- A new tool is registered in `src/server.ts` and documented in `README.md`.

## Be careful

- **Never publish.** No `npm publish` and no GitHub release (a release publishes to npm). Pushing
  `docs/` to main updates the public site. Changes go through a pull request.
- **Never commit career data.** `data/career/` and `data/pipeline/` are private. The person in
  `data/example/` is fictional. Don't weaken the leak guard to get a pass.
- **The product must not invent facts** about someone's career, dates or pay. Unknown stays
  unknown or becomes a `[confirm]` slot. Keep that in every prompt, skill and tool.
- **Skill wording is scanned.** The Claude directory refuses shell commands, environment variables
  and words that read as secrets. `scripts/build-plugin-skills.mjs` checks this in CI.
- **`dashboard/` is frozen** (`dashboard/FROZEN.md`). Dashboard work goes in `src/dashboard-lite/`.
- **The Evals workflow spends real money** on model calls. Run it only when asked.
