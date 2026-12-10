# Career Compass mini apps

Three small, single-purpose Claude artifacts for Explore, each a quick way into Career Compass:

| App | Artifact | Capabilities |
|---|---|---|
| 30-second fit check | https://claude.ai/artifact/U3tpG6b56YYyuhQCybcWnA | sample |
| Mock interviewer | https://claude.ai/artifact/RnHyUsGHzJr4F5m1upogDi | sample, dictation, tts |
| Offer call rehearsal | https://claude.ai/artifact/N9QzqyXZ9d134XZSLiuo2c | sample, dictation, tts |

- No tools, no db, no telemetry. Each Claude call is one `sample.json` with a short prompt (well under the 256 KB cap), so the 16-tool limit never applies.
- Truth rules from the career-compass skill are in every prompt (`TRUTH` in `src/shared.js`), and the fit verdict's counts are computed by the page so they always add up.
- Visitors to a shared copy can't ask Claude: each page opens on a marked sample (Alex Rivera, fictional) and says "Make your own" when `sample` is unavailable.

Build: `node mini-apps/build.mjs` writes `dist/<app>/index.html` from `src/` (shared CSS and JS inlined; cross-links from `links.json`). Covers live in `thumbs/<app>/`. Republish each with the artifacts server's `publish_files` (index.html, thumb.png, thumb-dark.png).

Tests (Playwright, mocked `window.claude`): `test/flows.cjs` runs all three flows and checks for sideways scroll at 1280/720/390; `test/injection.cjs` feeds script-injection payloads through every field Claude returns and every input, and fails if any handler, `javascript:` link or script runs. No page renders markdown: all model and pasted text goes through `esc()` or `textContent`.
