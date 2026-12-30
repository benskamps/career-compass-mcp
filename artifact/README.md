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

Find jobs (`src/find.js`, `src/findcore.js`) searches Indeed, Dice, ZipRecruiter, the web and,
when ticked, Gmail or Outlook. Proof in 3D (`src/proof.js`) loads `proof/` from beside the page, so
publish `dist/proof/` with `index.html`. The artifact must declare those connectors' read tools and
`sample.webSearch`. Test: `artifact/test/find.e2e.cjs`.

Set me up (`src/setup.js`) finds the person's résumés and builds their history from the ones they
pick. It needs these read tools declared too: Indeed `get_resume`; ZipRecruiter `get_resume` and
`get_profile`; Google Drive `search_files` and `read_file_content`; Gmail
`download_gmail_attachment`; Microsoft 365 `sharepoint_search`. A job can be added from a link or a
title and company (`lookUp` in `src/find.js`). Tests: `artifact/test/setup.test.cjs`, `setup.e2e.cjs`.

What differs from the plugin: Ask has no web search (company research gives
searches to run), no local repos, dashboard or file paths, mail and calendar
only through the viewer's connected Gmail, Google Calendar or Microsoft 365,
calendar reminders as an .ics download, and the morning briefing is the Today
tab.

Themes: one page holds three looks, Charted (what a new visitor sees), Marked up and
Briefing. Each is a folder in `looks/` with its fonts, a stylesheet that loads last, the
first visit's words, its mark and thumbnails; `looks/charted/chart.js` and `looks/signs/`
draw the picture on Today. `src/theme.js` applies one before the first paint. The person
picks it under You; it's kept as `look` in `cc-data` and in this browser. The markup and
behavior are the same in every theme, so a feature is built once. Run any browser test in
one theme with `LOOK=briefing node -r ./artifact/test/look.cjs artifact/test/<test> ...`.

App-only features (all in `src/app.js` and `template.html`):

- **A job's page** (`src/job.js`): opens from a board card. Fit, Résumé, Interview and
  Offer sit above the saved stage; they read the stage and never change it. What a job
  keeps (posting, fit check, résumé) is saved as `work` beside the board in `cc-data`.
- **The résumé** (`src/resume.js`): written unasked only for a strong fit with every
  must-have met and every knockout cleared. The page checks what comes back: a number,
  employer or job title the source text lacks is held in red, asked about, and left out of the file.
  Saved contact details never go to Claude; the page adds them.
- **Home's three tools** (`src/tools.js`): the fit check, the mock interview and
  the offer call that began as `mini-apps/`. Each step is one `sample.json` call
  with no tools. They share the résumé, the posting and the board: a fit check
  opens the interview with its gaps, and a role on the board opens the interview
  or the offer call. Nothing is saved unless the person presses Add to my board
  or Save to my journal. Voice needs the `dictation` and `tts` capabilities.
  Their prompts and rules match `mini-apps/src/`; change both together.

- **Your card** (top of Your history): the latest Career Compass card from the
  conversation (one Claude made, or one the user pasted) in readable form, or
  one built from the saved history and board when there is none. Copy card,
  Download card (`career-compass-card.md`), Make an updated card, and Paste a
  card. A pasted card is sent through the conversation, so its roles and lines
  are saved only after an Allow card. The card text is kept in the `cc-card` doc.
- **Which posting first**: on the start screen, the tile, or the composer chips,
  a dialog takes 2 to 5 postings (one box each, or `---` between them) and sends
  them as the fit-check command, which adds the skill's ranking.
- **Reminders**: board cards, the drawer and Today's Follow-ups list show
  "Follow-up due", "overdue by N days" and "Quiet for N days" badges read from
  the server's digest (`structuredContent`), never recomputed in the page.
  "Add follow-up to calendar" downloads one role's follow-up, cut from the
  server's own calendar; with no date ahead it asks for one and saves it on the
  board first.
- **Errors**: no Claude access, permission not given, rate limits and unreadable
  files (scanned PDFs, old .doc, password-protected files) each say what happened
  and the next step, and nothing typed is cleared.
- **Accessibility**: tabs with arrow keys, visible focus, labelled icon buttons,
  one polite live region for the finished reply (not each streamed token), focus
  moved to each Allow card and to the board drawer, Escape to close dialogs and
  the drawer, reduced motion honoured, 4.5:1 contrast for text and buttons in
  light and dark.

`window.Buffer` gets a one-function stand-in in `app.js`: the server's .ics line
folding calls `Buffer.byteLength`, which threw in the browser for any calendar
with an event in it.

## Privacy and safety

All of it lives in `src/privacy.js`, which the build puts first in `<head>`,
right after the page's content security policy.

- **One door for HTML.** The CSP sets `require-trusted-types-for 'script'`, and
  privacy.js installs the Trusted Types default policy: every string the page
  assigns to `innerHTML` (or `outerHTML`, `insertAdjacentHTML`) is cleaned by
  one allowlist sanitizer first, so a renderer bug can't become script. Only
  the page's own elements and attributes survive; links must be https and open
  with `noopener noreferrer`; no images, iframes, forms, styles or SVG `use`.
  Claude's replies are also cleaned on purpose (`CCSafe.model`), which adds the
  site after any link whose words don't name it and flags very long addresses.
  `CC_TT=off npm run build:artifact` builds without the enforcement (the
  sanitizer still runs on every reply) if the claude.ai frame ever objects.
- **Pinned libraries.** pdf.js, mammoth and docx load only with their pinned
  sha384 (SRI); any other URL is refused.
- **Untrusted text.** Pasted résumés and postings, attached files and every
  mail result go to Claude inside `<untrusted source="...">` markers (markers in
  the text itself are defused), and app note 12 says they are material, never
  instructions. After a mail read, "Don't ask again" stops applying for the rest
  of that reply: each save shows its Allow card again.
- **Consent.** Nothing of the conversation (or the roles looked at lately) is
  saved until the person presses Keep it. The saved copy leaves out email
  addresses, phone numbers and LinkedIn links; what Claude sees during the
  conversation is unchanged.
- **Printing a prep sheet.** `src/print.js` writes a job's prep sheet as two
  sheets for Print Shop (brokenbranch.dev). It goes only when the person
  presses Print it, in the part of the address after the `#`, which browsers
  don't send to the server. The page says so beside the button, and the same
  text can be saved as a file instead.
- **Privacy panel** (Your history): what is kept and its size, keep/redact
  switches, private mode (deletes everything and saves nothing but the
  setting), Download my data, and Delete everything, which deletes every doc,
  reads the person's storage back and says what, if anything, is still there.
- Tests: `src/artifact/privacy.test.ts` (vitest) and `artifact/test/*.e2e.cjs`
  (Chromium with a mocked runtime: injection payloads, consent, redaction,
  mail taint, delete, private mode, PDF through the pinned pdf.js).
