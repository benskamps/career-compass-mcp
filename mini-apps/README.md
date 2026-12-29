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

Build: `node mini-apps/build.mjs` writes `dist/<app>/index.html` from `src/` (shared CSS and JS inlined; type and mark from the app's Charted theme; cross-links from `links.json`, each with a link to the same step in the app). Covers live in `thumbs/<app>/`. Republish each with the artifacts server's `publish_files` (index.html, thumb.png, thumb-dark.png).

Tests (Playwright, mocked `window.claude` in `test/mock.cjs`; run from any folder where `require("playwright")` works, after building):
- `node mini-apps/test/flows.cjs`: all three flows; no sideways scroll at 1280/720/390 in both themes; the verdict rules (a failed knockout forces long shot; strong needs must-haves behind it; exact verdict matching); one call per double submit; a failed second check keeps the first result; SRI on the file readers; the mic stops on Send; Start over and Change the offer drop late replies; a failed first question returns to the setup; Stop ends a hung call; huge CJK pastes stay under the size cap.
- `node mini-apps/test/injection.cjs`: script-injection payloads and wrongly typed values through every field Claude returns and every input. It fails on any `on*` attribute, script, iframe, img or `javascript:` link in the page's output areas, and on "[object Object]" or "undefined" shown to the user. Pasted closing tags are neutralized.

No page renders markdown: all model and pasted text goes through `esc()` or `textContent`. Pasted text sits in tagged blocks with closing tags neutralized, and the JSON-only rule is repeated after the data. The file readers (pdf.js, mammoth) load from cdnjs only, pinned, with SRI.
