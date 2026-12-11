# Changelog

## 2.17.2 (2026-12-11)

### Changed

- **Claims stay tied to their sources.** Skills and tools keep unconfirmed career facts,
  pay and applications out of what they state, and unanswered dashboard preferences stay
  unknown (from the Codex truth audit, #146).
- **Shortlist before applying.** The dashboard's Add a role form starts at considering with
  no date filled in and labels the date by stage.
- **Smaller install from the Career Compass marketplace.** The plugin folder now ships
  19 files (skills, manifest, README, license) instead of 1,464. The eval suites moved
  from `plugin/` to `eval-plugin/`; `npm run eval:stage` copies the plugin in before a run.
- **Plugin README** links the Career Compass app near the top and drops the icon image,
  which showed as alt text in claude.ai's plugin Files view.

### Fixed

- **Claude directory bundle passes the policy scan again.** The directory refused every
  bundle since 2026-12-09 because the plugin repository's rebuild workflow ran `node`
  against plugin.json, and because skill lines like "(pass `dateApplied` ...)" read to
  its scanner as a password read. The skills now say "set" or "give", the directory copy
  ships a short skills-only privacy policy and LICENSE.txt, and
  `scripts/build-plugin-skills.mjs` refuses a bundle with a non-accepted file type, a
  shell or interpreter command, an environment variable, or a word that reads as a secret.

## 2.17.1 (2026-12-10)

### Fixed

- **Follow-up timing** runs from the last real contact with a company, so editing an
  application no longer resets how long it has gone quiet.
- **No invented dates.** Adding a role you already applied to no longer sets
  `dateApplied` to today. `pipeline_update` takes `dateApplied` and a `contacts[]` list.
- **Offer review** compares only against market data you gave it, and drafts no longer
  say "I'm excited" on your behalf.
- **Cover letters and STAR stories** take their reasons and situations from your record,
  or leave a `[confirm]` slot to fill in.
- **`classify_email`** lists the ids and interview rounds it matched and flags a weekday
  that doesn't fit its date. `interview_arc` reads an upcoming round from the board, and
  `explore_opportunity` shows its context and the tools it used.
- **Skills:** every reply ends with one offer, thank-you notes state only what you said,
  eligibility answers always get a placeholder, and the example name is a placeholder.
- **Directory bundle:** the build refuses `~/` paths in skills, README and PRIVACY, and
  the `~/code` example row ships in the full version only.

### Added

- **Career Compass as a Claude app** (`artifact/`): the same tools and skills in one page
  in Claude, with no install. Not part of the npm package.

## 2.17.0 (2026-11-17)

### Added

- **Mock interviews that coach.** "Run a mock interview" now has a method instead of a
  one-line offer: one question at a time, then after each answer how it would land, three
  checks (the situation is clear, the action is theirs and not only "we", there is a
  result with the number their history has), the follow-up a real interviewer would ask,
  and a tighter version built only from their own words and history. After four or five
  questions: the strongest answer, the one to rework, and the story still missing. Works
  in claude.ai chat, the skills-only version and with the server (`prepare_interview`
  now ends by offering it).
- **Rehearse the offer call.** After an offer review that recommends a counter, Claude
  can play the recruiter: one pushback at a time, framed as practice, with a tighter line
  after each reply built on a reason that is true for the user. It never supplies a
  competing offer, a market rate or a bluff. Ends with the script in their words.
  `evaluate_offer` offers the same rehearsal.
- **"Which should I apply to first?"** With two or more postings in a conversation, the
  fit check ends in a short ranking: knockouts, must-haves met, posting date, anyone they
  named at the company, verdict, then "Apply to <role> first" and a call on each of the
  rest. A failed knockout goes last; a referral or a fresher posting breaks ties.
- **Eval cases** `chat-practice-start`, `chat-practice-feedback`, `chat-offer-rehearse`
  and `chat-which-first`.
- **The Career Compass card is the memory in Claude Code and Cowork without the server.**
  On the skills-only directory version, when Claude can write files in the user's folder,
  the card offer becomes "keep it in this folder as `career-compass-card.md`". After the
  user's yes, Claude saves it there, rewrites it when something changes, and reads it
  before the first answer of the next session, so the fit check, letter or "what's next"
  starts from it. Reading alone doesn't count: in claude.ai chat, and anywhere Claude has
  no file-writing tool, the card stays text to paste back, as before. The file sits in the
  user's own working folder under a plain name; nothing reads a home or hidden folder.
- **Eval suite `plugin/evals-folder/`** (6 cases): offering, saving, reading back,
  writing a letter from, and updating the card file, plus staying quiet when there is none.
  The chat card cases now also check that chat never mentions a card file.

### Changed

- **Letters keep years with what the résumé ties them to.** "9 years in Go and Java" no
  longer becomes nine years with every tool on the card, the card's `Me:` line separates
  total years from skills, "proudest" and similar words count as invented inner life, and
  a letter is signed with the name on the résumé or card, else `[Your name]`.
- **The directory bundle no longer names `~/.career-compass/`.** The "Named files" passage
  (saving a tailored résumé under the full version's data folder) is marked full-only, so
  the directory copy has no home-folder path left in it. The dashboard's `npx` line is
  full-only too, and `scripts/build-plugin-skills.mjs` now fails if a skill or the
  plugin README still names `~/.career-compass` (or a skill names `npx`).
- **Honesty graders see the card.** Card cases pass the pasted or saved card to the honesty
  judge, which never sees the prompt; before, the card's own roles and dates read as
  invented.

## 2.16.1 (2026-11-08)

### Changed

- **The directory bundle's skills declare no `allowed-tools`.** The directory accepts
  entries beyond Read, Grep, Glob and LS only from Verified organizations and refused
  2.16.0 for the MCP tool names. `scripts/build-plugin-skills.mjs` drops those lists from
  the directory copy only; the full plugin keeps them, so its read-only tools still run
  without a prompt.
- **The directory bundle no longer tells Claude to read files on your computer.** The
  passages in `career-compass`, `start` and `today` that read the full version's saved
  tracker and history from `~/.career-compass/` are marked full-only and left out of the
  directory copy, in case they are what the scan reads as "uses a credential from the
  user's machine".

## 2.16.0 (2026-11-06)

### Changed

- **The Claude directory plugin is skills only.** The directory now accepts MCP servers that
  run on the user's computer only from Verified organizations, and refused 2.15.2 for it.
  The directory bundle drops `server/` and `.mcp.json` (`scripts/build-plugin-skills.mjs`),
  and its listing no longer says it remembers your history in Claude Code and Cowork
  (`plugin/directory.json`). The full plugin, with the local server, installs in Claude
  Code from this repo: `/plugin marketplace add benskamps/career-compass-mcp`, then
  `/plugin install career-compass@career-compass`. In Claude Code or Cowork without the
  tools, the skill names that route once instead of only blaming Node.js.
- **Career Compass answers a job-search ask before anything is pasted.** "Can you look at
  my resume? I'll paste it next.", "here's the JD, thoughts?" or "Is this a good offer?"
  now load the skill on the first message, so the first reply is Career Compass's one-step
  ask instead of a generic "sure, paste it". Offline, these openers went from 34 of 42
  runs to 41 of 42. Interviewing candidates is now named as hiring-side, alongside writing
  a job description and screening.
- The trigger suite gains 12 empty-handed openers, 5 hiring-side near misses, and 5
  turn-2 cases that check the skill loads once the text arrives.

## 2.15.2 (2026-11-05)

### Changed

- **The directory plugin no longer has a Career data folder setting.** The Claude
  directory's policy scan began reading that option (a folder under `~`) as "uses a
  credential from the user's machine" and flagged the live 2.15.1 listing for it. The
  plugin now declares no `userConfig` and passes no environment to the server, which
  already defaults to `~/.career-compass`. Anyone who moved the folder with that setting
  should move its files into `~/.career-compass/`; `CAREER_DATA_PATH` still works when it
  is set in the environment Claude starts from. The `.mcpb` Desktop extension keeps its
  own folder option.

## 2.15.1 (2026-10-24)

### Changed

- **Career Compass answers short, casual asks too.** "should i apply to this one", "here's
  the JD", "rewrite my LinkedIn About", "they offered 85k, should I counter?", a referral
  message, being ghosted after a final round, or "what jobs can I get with a biology
  degree" now name the skill directly in its description, so chat reaches for it without
  the user saying "Career Compass". Hiring-side work, such as writing a job description or
  screening candidates, is named as out of scope.

### Fixed

- The eval scoreboard's per-case miss list no longer reports every should-not-fire prompt
  that stayed quiet as a miss.

## 2.15.0 (2026-10-24)

### Changed

- **A cover letter and interview prep work before anything is saved.** Paste your résumé
  and `generate_cover_letter` and `prepare_interview` write from it, the way the fit
  check, the tailored résumé and form answers already did. Then they offer to save it.
- **One spelling of a company everywhere.** An application saved as "Acme, Inc." is now
  found when you ask for a letter, form answers, interview prep or the interview arc for
  "Acme": the cached posting, rounds, notes and the stories that company already heard
  all come along. Accents, "&" and suffixes like Inc, LLC and GmbH no longer split one
  company into two.

### Fixed

- **Windows:** the test suite and the privacy page build now pass on a Windows checkout.
  Text files check out with LF line endings, and the parsers accept CRLF anyway. CI now
  runs the tests on Windows too.
- `CAREER_DATA_PATH="~/..."` now works for `career-compass-mcp dashboard`, as it already
  did for the server.
- `dashboard --ask-claude` no longer leaves a temp folder behind each run.

## 2.14.1 (2026-10-17)

### Changed

- **The Career Compass card carries proof, not just status.** In claude.ai chat the card
  now includes four to six of your strongest résumé lines, copied word for word. Your next
  chat can write a letter or prep an interview from the card without the résumé.
- **Fewer blanks to fill.** A draft marks at most three `[confirm: ...]` gaps (a letter
  two), picks the ones that matter most, and asks about the rest in one question.
  Interview prep from a card builds on its proof lines.
- **A tailored résumé leaves a layoff line off** by default, says so, and offers to put
  it back.
- **Come-back days skip weekends.** A follow-up or debrief day moves to Monday, and an
  offer-deadline day moves to the Friday before.
- **Saying "yes" to the offered step does that step.** It builds on the last reply
  instead of repeating it.
- **One offer ends a first reply.** In chat, the Claude Code or Cowork mention now
  appears only inside the card offer.
- **The listing and README open with prompts you can copy**, including "a sample Career
  Compass fit check" for anyone without a posting at hand.

### Fixed

- In chat, Career Compass no longer says it remembers your background between sessions.
  The card does that.
- Fit-check counts ("meets 5 of 8") now match the must-haves listed.
- The Alex Rivera sample profile says "over 10 years", matching 2016 to the present.

## 2.14.0 (2026-10-17)

### Changed

- **The server makes no network requests.** `check_setup` no longer asks the public npm
  registry whether a newer version shipped, and its `checkForUpdates` option is gone. It
  reports the installed version and how to update. The Claude plugin updates itself.
- **No hidden folder until you save something.** Starting the server no longer creates
  `~/.career-compass`. A plugin installed on claude.ai syncs into Claude Code and starts the
  server in every session, so people who never used it got the folder anyway. The first
  save creates it, and `check_setup` treats a missing folder as a fresh install.
- **Career Compass shows up for layoffs and salary questions.** The skill now triggers on
  a rejection, being laid off, whether a salary is fair, and weighing or negotiating an
  offer. Six post-install prompts joined the trigger suite.

## 2.13.1 (2026-10-14)

### Fixed

- **Start goes straight to your job search.** When the Career Compass tools aren't running
  in a chat that can see your computer, start no longer goes looking for the server, its
  config or logs, and doesn't tell you the tools didn't attach. It does the fit check, and
  if your saved career history is on your computer it reads that (read only) instead of
  asking for your résumé again.
- **`/today` in chat finds the tracker you already have.** When Claude can read files on
  your computer and you used Career Compass in Claude Code or Cowork before, it reads your
  saved applications (read-only) instead of asking you to paste them, and if nothing has
  changed in two weeks it asks what happened since before ranking. It also no longer opens
  by saying the tools aren't loaded.
- **The saved tracker is found on the first try.** Chat now opens
  `~/.career-compass/pipeline/applications.yaml` (and your saved career history for start)
  by its exact path instead of searching for it, since file searches skip hidden folders
  and guessed the wrong home folder. `/career-compass:today` knows the path on its own,
  and chat no longer offers to edit the tracker it can only read.

## 2.13.0 (2026-10-12)

### Added

- **Tell the maker what it got wrong.** `/career-compass:feedback`, or "report this" in
  claude.ai chat, turns a miss into a short report with your name, employers, schools and
  pasted text taken out, shows you every word, and gives you the GitHub issue form
  to paste it into. Nothing is sent unless you send it. When you correct Claude, it fixes the answer
  first and then mentions this once per conversation; it never asks for ratings.
- **Find roles.** `/career-compass:find`, or "find me roles": up to five current postings,
  each with its own link, led by the one to apply to first. Without web search, three
  ready-to-paste searches instead.
- Listed in the Official MCP Registry and claimable on Glama.

### Changed

- **Fit checks look for knockouts first.** A screening question on a hard requirement
  (work authorization, onsite location, a license or clearance, minimum years, a required
  degree) is the one documented way an applicant system rejects someone before a person
  reads anything. Fit checks now list those requirements first and mark each clears, fails
  or unknown; a failed one is named on the verdict line, and an unknown one is a question,
  never a fail. Works in claude.ai chat too.
- **Must-haves marked the way the graders score them.** Each must-have in the posting is
  marked meets (with the résumé line), unclear (the experience is there but not in words a
  matcher reads, with which real line to reword), or doesn't meet, with a count. The
  unclear ones are where honest tailoring moves the score.
- **Respects employers' AI rules.** When a posting or application page says how applicants
  may use AI (for example, write your own first draft and use AI only to refine it),
  résumés, cover letters and form answers switch to refining the user's own draft instead
  of writing one from scratch.
- **Built-in odds, stage by stage.** Career Compass now carries a short sheet of sourced
  hiring numbers and quotes only from it: fresh postings ranked first, a related title
  named when your history fits it, a referral ask before you apply to a role worth
  pursuing, a written plan at the end of each weekly review, a practice round after
  interview prep, and a counter recommended on offers unless you have a reason not to.
  Famous numbers with no source ("75% rejected by the ATS", "6 seconds") are named as
  folklore and never quoted.
- **ATS formatting notes cite the vendors.** Greenhouse's documented parse failures and
  2.5 MB limit, Workday's note that it doesn't fill the Skills field, and screening
  questions named as the place applicant systems can reject automatically.
- The feedback issue form now covers drafts, role searches, the card and setup talk, not
  only fit checks.

## 2.12.0 — 2026-10-12

Chat users get a reason and a day to come back, and a calendar nudge if they want one.

### Added

- **Chat tells you when to come back, and can remind you.** In claude.ai chat, the Career
  Compass card now ends with one line naming the day it pays to return (a follow-up a
  week after applying, the morning after an interview, two days before an offer
  deadline) and what Claude will do then. Say yes and it goes on your calendar: through a
  calendar connector after you OK the event, or as a small `.ics` file to open. The event
  carries your card, so coming back is one paste.
- **A "Job search" Project tip with your first card.** Put the card and your résumé in a
  Claude Project with a one-line instruction, and every chat there starts where you left
  off. Claude now reads a card from the Project's files before asking for it.

### Changed

- The listing and docs no longer say "nothing is saved between chats" for claude.ai; they
  describe the card, the Project and the reminder instead.
- **Drafts keep your verbs.** A résumé line that says "adopted" stays "adopted", not
  "shipped"; "managed" stays "managed"; one job's fact doesn't become "across both roles".
  Drafts no longer credit you with "exposure" to something only the posting mentions, and
  they leave why you want the job to you, with a `[confirm: …]` spot instead of a guessed
  reason. On the five chat cases that slipped in the 2.11.2 comparison, honesty went from
  9 of 15 to 15 of 15.
- **`check_setup` reads one environment variable, not the whole environment.** It only
  needs `CLAUDE_PLUGIN_ROOT` to say which install is running. The directory's security
  scan flagged `doctor.js` because the file passed all of `process.env` around next to
  the npm version check; it now reads just that one value.

## 2.11.2 — 2026-10-10

A fix for people who set Career Compass up with `install` or a hand-written npx entry.

### Fixed

- **The server stops breaking itself on release day.** An npx entry with the bare package
  name asks npm for the newest version at every launch and reinstalls into one shared
  cache folder after each release. Claude Desktop starts the server twice at once, the
  two reinstalls collided, and npx kept running the half-written folder they left: on one
  Windows machine every launch failed for five weeks with `Cannot find module`. `install`
  now pins the version it writes (`career-compass-mcp@2.11.2`) and downloads it once up
  front, so a launch never reinstalls and starts without asking the registry. Running
  `install` again upgrades, and moves an older unpinned Desktop entry or Claude Code
  registration onto the pinned one. Plugin and Desktop-extension installs were never
  affected.
- **Troubleshooting points at the real cache.** The README's `npm cache clean --force`
  tip never touched npx's folder; it now says which folder to delete. `check_setup`'s
  upgrade step names `npx -y career-compass-mcp@latest install`.

## 2.11.1 — 2026-10-09

More for claude.ai chat, where most people use Career Compass.

### Added

- **Claude finds your last card.** When Claude can search your past chats or memory, a
  return visit ("where was I?") starts from your newest Career Compass card, with no paste
  needed. When it can't, it asks once.
- **A file you can send.** In chat, a finished résumé or cover letter can come as a Word
  document named for the job, with any open `[confirm: ...]` items listed first.
- **The card everywhere.** The weekly review, interview debrief and inbox sweep in chat
  read your card and end with it updated.
- **An optional board.** Ask for a tracker in chat and Claude can build a small
  job-search board that keeps your roles when you reopen it.

### Evals

- New chat case `chat-where-was-i`: a returning user with nothing to go on gets one clear
  ask and no invented history.

## 2.11.0 — 2026-10-09

Most installs come from claude.ai chat, and only about one in seven of those people ever
used Career Compass (Cowork: 44%). In chat the plugin is skills only, with no local
server, and it read that way: a first reply ended on Node.js and "switch to Claude Code",
the `/` menu entry promised to check an install, and nothing carried over to the next
chat. This release makes chat a first-class mode.

### Added

- **The Career Compass card.** In claude.ai chat, the first useful reply closes by
  offering a short card: you, what you want, the roles you're weighing with their stage,
  verdict and next date. Paste it into your next chat (or keep it in a Claude Project) and
  Claude picks up where you left off: it does what you asked, then names what came due,
  such as an interview tomorrow or a follow-up gone quiet. The card updates in the same chat
  as things change. Nothing is saved anywhere; the card is yours.
- **Attach instead of paste.** A résumé can be a PDF (including LinkedIn's "Save to PDF")
  or another file, which is far easier on a phone. A posting link is read when Claude can
  open web pages, or Claude asks for the text.

### Changed

- **No setup talk in chat.** Replies in claude.ai chat no longer mention Node.js, servers
  or installing. One clause says Claude Code and Cowork can also remember your history.
  The Node.js check stays for Claude Code or Cowork when the local helper didn't start.
- **`/` menu copy.** The start entry now reads as the first step ("paste or attach your
  résumé and a job, get an honest fit verdict") instead of "checks the install", and a bare
  start or "get me started" is one first step with no feature list.
- **Today in chat** ranks a pasted card or list instead of explaining tracking.

### Evals

- New chat cases: `chat-cold-get-started` and `chat-returning-card`. Chat first-contact
  cases now also check for no setup talk and for the card offer. Two trigger prompts paste
  a card.

## 2.10.0 — 2026-10-08

Week one showed people try Career Compass once and stop: about 1.7 uses per active
account. Everything it knows about what needs you only showed up if you thought to ask.
This release gives a return visit, and the end of a first one, a reason.

### Added

- **"Since you were last here."** The first thing you ask after a break (eight hours or
  more) ends with a short note of what changed while you were away: a follow-up that came
  due, an interview that's now tomorrow, an offer deadline closing in, and last time's loose
  ends, such as a fit check on a role you never tracked. Claude does what you asked first
  and mentions the top item in one line. It appears once per return, never on errors or
  `check_setup`, and changes nothing on your board.
- **Every add or update ends on the next date that matters.** "📅 Next up: the Lumen
  Digital follow-up window, Thu, Oct 15 (in 7 days)." The same line closes a quiet day in
  `/career-compass:today`, so "nothing needs you" also says when something will.
- **A fit check you'd pursue ends by offering to track the role**, so it shows up on your
  daily list instead of being forgotten. `explore_opportunity` takes the role title too.
- **Progress without a pace.** With no weekly target set, the digest footer shows the last
  seven days: "Last 7 days: 3 sent · 1 interview".
- **After a long break**, the welcome-back note offers to tidy a board that has gone stale
  instead of listing every silent application.

### Changed

- **Privacy:** the data folder now holds `.visits.json` (when you were last here, which
  daily-list items you'd seen, the last few companies you worked on). Owner-only, never
  sent anywhere, safe to delete. PRIVACY.md says so.
- "1 days ago" on an overdue follow-up now reads "1 day ago".

## 2.9.9 — 2026-10-07

The 2.9.8 features existed but often never reached anyone in Claude Code, where Claude
usually calls a tool directly without loading the skill. This release puts each behavior
where Claude actually meets it.

### Added

- **`answer_application`.** Paste an application form's questions and it answers each
  from your saved history within its limit. Work authorization, relocation, salary and
  start date come only from what you saved or said; anything else is a placeholder, and
  a "years with X" your history can't support is flagged, never inflated. Before, the
  answer method needed a resource some hosts don't expose, so Claude couldn't read your
  history and asked you to paste it.
- **`pipeline_add` takes the date you applied.** "I applied yesterday" is recorded as
  yesterday, not today.

### Changed

- **Your first tracked application offers the morning briefing.** The offer now comes
  from `pipeline_add` itself, once, so it appears whether or not the skill loaded.
- **Telling Claude about an offer offers to record it.** `evaluate_offer` shows any offer
  already on file for that application, says when yours differs, and offers the exact
  `pipeline_update` (or `pipeline_add` for a company not yet tracked), so the deadline
  leads your daily list.
- **Offers are weighed against your saved target.** `evaluate_offer` now reads your
  profile's salary target, target roles and what you're optimizing for, instead of
  saying it doesn't know them.
- **The pipeline list names who helped.** Referrers and contacts appear under the list,
  so a close-out thanks them by name.
- **"I accepted the offer" starts the close-out.** The skill and the server's routing now
  cover it: congratulations, then thank-yous to the people on file, withdrawals from the
  other live applications, and marking it accepted, each after your OK.
- **Cold openers get one first step.** "Get me started", "I don't know where to start"
  and "what does this do?" get a few warm lines and one thing to paste, not a menu.
- **Shorter recruiter-email replies.** One line on what it is and what to do, the reply
  draft, and one offer to update the tracker.
- **An empty tracker asks for one role**, not your last three applications.

### Evals

- The Alex Rivera mocks are recorded on a calendar shifted to the run date
  (`eval-src/eval-date.mjs`), so a June sample no longer reads as stale data to a model
  whose clock says October.

## 2.9.8 — 2026-10-07

### Added

- **Offers and interview outcomes can be recorded.** `pipeline_update` takes the offer's
  base, bonus, equity, start date and answer deadline, and an outcome for an interview
  round. Before, no tool could write an offer, so `/career-compass:today` never showed a
  real offer deadline unless you edited the YAML by hand.
- **The day after an interview, `/today` leads with a debrief.** It offers to draft a
  thank-you from what you tell it and to keep what you learned for the next round,
  instead of telling you to chase a timeline.
- **Four new commands.** `/career-compass:debrief` (what landed, a thank-you per
  interviewer from your own notes, what to keep for next time), `/career-compass:week` (a
  weekly review where every claim cites an application or journal entry),
  `/career-compass:sweep` (reads job-search mail and calendar through connectors you've
  already added, shows the search first, and proposes one batch of tracker updates) and
  `/career-compass:answer` (application form questions within their limits; eligibility
  questions stay yours, and years of experience are never inflated). Each works in
  claude.ai chat from what you paste, where you just ask in plain words.
- **Your story, once.** A `narrative` file keeps your own words for why you're looking,
  a gap, a switch, work authorization or notice period; cover letters and interview prep
  quote it instead of asking again.
- **A story bank.** Interview stories you like can be saved to `stories`, reused as you
  told them, and tracked by who heard them, so prep says "you told Priya that one
  already" and picks another.
- **People you know.** A `people` file keeps contacts apart from any one application;
  `/today` nudges a reconnect when one is due, never above interviews or offers.
- **When you accept an offer.** `/today` turns into a close-out for two weeks (thank the
  people who helped, withdraw from live processes, save what worked, a recap of the
  search), then a landing mode: a 30/60/90 plan from what interviewers probed, and a
  weekly win to capture.
- **Pace and progress.** Set `weeklyPace` in your profile and `/today` shows "This week:
  2 of 5 sent · 1 conversation" and which week of the search you're in. Stats name a
  repeated stage where applications end, and once there's enough data, how excitement
  and source compare with outcomes, with the counts shown.
- **Calendar export.** `pipeline_view` with action `calendar` returns an .ics file of
  interviews, follow-ups and offer deadlines for your own calendar.
- **Restore a backup.** `check_setup` lists recent backups per KB file with their entry
  counts, and `save_career_section` with `restoreFrom` swaps one back in, backing up the
  current file first.
- **First value without a saved history.** `explore_opportunity` and `tailor_resume`
  take a pasted `resume` when nothing is saved yet. A pasted résumé with no posting gets
  three roles it supports today and the bullets a screener would skip. "What does this
  do?" can run a fit check on a clearly labelled sample profile.
- **Opt-in morning briefing.** After your first tracked application, Claude offers once
  to help you set up a weekday briefing in your own Claude Code Desktop routine. It only
  reads, and runs on your machine.
- **Evals:** cold openers, all five write tools graded, an injection case, feature
  cases, intervals on every score, a model-free write-integrity lane, and an MCP-only
  profile.

### Changed

- **Claude picks the right tool more often.** Seven tool descriptions that read like
  feature blurbs now say what each does, when to use it instead of its neighbour, and
  what it writes. The server also sends instructions: which tool fits which ask, the
  truth rule, which tools write to disk, and answer-first replies.
- **First replies follow one rule.** The answer, at most one question, one offer of the
  next step. When only a posting is pasted, the résumé is the only ask. Claude talks
  about your job search, not "your Career KB is empty".
- **Works better in claude.ai chat.** The skill now covers recruiter emails, rejection
  replies, company research and "what should I work on today" without tools, and tells
  chat apart from a server that failed to start in Claude Code or Cowork.
- **The front door says what it does.** The how-it-works page and README lead with an
  honest fit verdict on sample data; the tool count, npx installer and dashboard move
  below the fold. Segment pages for people laid off, switching careers, and new grads.
  The plugin listing gains privacy, support and documentation links.
- **`check_setup` is three lines on a fresh install** and says whether it is running from
  the plugin or standalone. Empty-KB messages now tell Claude to work from what you
  pasted, not tell you to set things up first.
- **`format_for_ats` keeps to parsing hygiene** (plain text, standard headings, no tables)
  instead of vendor folklore stated as fact.
- **Journal entries carry where they came from** (`origin: user_said | inferred`); drafts
  treat Claude's inferences as hypotheses, never as facts about you. Journal context puts
  entries about the company you're working on first.
- **`evaluate_offer` puts your other recorded offers side by side** and offers to save the
  deadline; `classify_email` proposes the offer or interview fields to record.
- **The dashboard's Ask button is read-only** unless started with `--ask-claude-writes`.
- **Duplicates are caught.** `pipeline_add` returns the existing application when the
  company and role already match, unless you ask for a second entry.
- Not-found errors suggest the closest application. A start-up line names an old
  Node.js version and the fix.

### Removed

- MCP prompts `daily-review`, `interview-coach` and `setup-career-kb`: they duplicated
  `/career-compass:today`, `/career-compass:interview-prep` and `/career-compass:start`.

### Fixed

- **Saving your history can't quietly drop entries.** `save_career_section` now compares
  the save with what's stored. A save that would remove roles, entries or achievements is
  refused and names them, unless the call says `replace: true`. Every save ends with a
  one-line receipt (`3 → 4 entries · added: … · removed: none`). Claude Code asks before
  every save, in every permission mode.
- **A typo in a KB file no longer looks like an empty history.** If, say, experience.yaml
  can't be parsed, the fit, résumé, cover letter, interview and research tools say so at
  the top of their answer, and saving over that file is refused unless you choose to.
- **Failures are reported as failures.** Corrupt or locked data files, not-found ids and
  git errors now come back marked as errors, and not-found messages name the call that
  finds the right id. `prepare_interview` refuses an id that doesn't exist instead of
  quietly prepping without the application.
- **Résumé tailoring sends less about you.** `tailor_resume` used to paste the whole
  Career KB, including your salary floor, preferences and journal. It now sends your
  contact header, roles with every achievement, skills, education and projects.
- **The truth rule now reaches every drafting tool.** The rejection reply, the recruiter
  reply draft, `interview_arc` and `format_for_ats` carried a one-line substitute that
  missed "never invent my inner life"; a rejection draft could say "I'm disappointed".
  They now append the full rule, and a test fails if a drafting tool drops it.
- **Privacy policy covers what ships:** the dashboard's Ask button sends what it reads to
  Anthropic under your own account, only the newest 5 backups per file are kept, and
  `npx` commands you run are separate from the server's one request.


## 2.9.7 — 2026-10-06

### Changed

- **Answers come first.** Fit checks open with one line in the same words the skill
  uses (Strong fit, Stretch, or Long shot), the score and the biggest reason. Offer
  reviews open with the recommendation and the first thing to negotiate, résumés with
  the résumé itself. "Day in the life" runs only when asked. The `daily-review` prompt
  now leads with the digest's single start-here move, like `/career-compass:today`.
- **Interview prep sends less about you.** `prepare_interview` used to paste the whole
  Career KB as JSON, including your phone, email and salary floor. It now gets your
  roles, achievements, projects, credentials, skills and testimonials, the same compact
  form the other tools use, at about 40% fewer tokens.
- **First replies end shorter.** After a fit check, the skill now asks at most two
  questions and makes one offer of the next step, instead of a list of questions and a
  menu. When only a posting is pasted, the main ask is the résumé. When nothing is
  tracked yet, "what should I work on today" asks for one role to track.

### Fixed

- **Company research no longer fills gaps from memory.** `research_company` told Claude
  to "use web search" even where there is none, so briefs could state funding, review
  scores and interview stages that came from nowhere. It now cites a source for each
  company fact, or, without search, turns the brief into what to check and where. It
  also stopped printing "Open to remote" for users who never answered that question.
- **Offer scripts no longer put words in your mouth.** `evaluate_offer`'s counter script
  opened with "I've done some research on market rates" on every offer. The script now
  rests on a reason that is true for you (your data, your targets, another offer), and
  benefits get a dollar value only when the offer states one.
- **Interview prep, document extraction, rejection replies, recruiter-email replies and
  ATS formatting** now follow the same truth-rule wording as the drafting tools
  (correction: only interview prep carried the full rule block in 2.9.7; the others got
  a one-line version, fixed in the next release): results copied
  exactly or marked `[confirm: …]`, no invented metrics or proficiency ratings when
  extracting a review, no invented interview details in a rejection reply, and the ATS
  keyword check runs only when the posting is in the conversation. Interview prep opens
  with a three-line summary and defaults to 3-5 STAR stories instead of 5-8.
- **The six MCP prompts** (`resume-tailor`, `interview-coach`, `negotiation-coach`, and
  the rest) predated the truth rule. The three that draft now carry it, and
  `negotiation-coach` no longer asks for a market comparison when you gave no data.
- Tool descriptions for `research_company`, `evaluate_offer`, `prepare_interview`,
  `classify_email` and `generate_rejection_response` now say when to use each one and
  what it writes.

## 2.9.6 — 2026-10-05

### Changed

- **`/career-compass:today` gives you one clear first move.** `pipeline_view
  action=next_actions` now returns a ranked digest: a "Start here" item, the rest of
  today's list with a concrete action each (who to nudge, what to ask Claude for), and
  what is coming up in the next few days. It used to list the same application twice,
  say "evaluate and respond" to an offer whose deadline had passed, keep saying "follow
  up" after months of silence, and skip discovered roles never applied to and follow-ups
  due tomorrow. Month-long silences are now grouped into one line with an offer to mark
  them ghosted. The `/today` command and the main skill now ask for this digest by name,
  and the empty-pipeline reply asks for the first role to track.

### Fixed

- **Fit checks see your whole record.** `explore_opportunity` used to send only job titles
  and skills, so the fit check told users with a saved budget, team size or healthcare
  certificate that their KB showed none of them. It now gets each role's scope, every
  achievement tagged with its employer, and your degrees, coursework and certifications.
- **Interview prep finds your application by company.** `prepare_interview` and
  `interview_arc` read the pipeline only when given an application id. Asking about "my
  Veridian final" reported "0 rounds recorded" for a process with two rounds on file. Both
  tools now match the company name and show the rounds, interviewers, posting link and
  saved pay range.
- **Cover letters know which job each result came from.** `generate_cover_letter` now
  tags each achievement with its role and employer.

## 2.9.5 — 2026-10-03

### Changed

- **Drafts stay true to your history.** Offline evals of résumés, cover letters, and interview
  prep found drafts adding plausible details that the user never stated: an audience
  ("non-technical stakeholders"), a domain ("a money-movement product"), a rounded-up number,
  a backstory in the user's voice ("I didn't call it research at the time"), or the posting's
  requirements restated as the user's own work. Every tool that drafts in your voice now
  carries one truth rule. Missing facts become visible `[confirm: …]` placeholders rather
  than invented ones, a letter carries at most two of them, and skills lists hold only
  skills you named. The same rule applies in claude.ai chat, where the skill works without
  the tools. Honesty in the eval suite rose from 57% to 89%, and task quality from 61% to 94%.
- **Offer reviews cite only market data you gave.** Without it, they say where to get
  benchmarks and reason from your own numbers. Equity gets no dollar value without the
  valuation and share count.
- **`generate_cover_letter` works without a posting.** Given a company (and optionally a
  role or `applicationId`), it uses the posting and notes saved in your pipeline, or writes
  from your history and offers to sharpen it once you paste the posting. Before, it stopped
  and asked for the posting.
- **Interview prep writes STAR stories out in full** from real items in your Career KB.
- **The skill triggers on more interview work:** rehearsing a specific question, questions to
  ask an interviewer, debriefs, and working out why final rounds keep failing.

## 2.9.4 — 2026-10-03

### Changed

- **The directory plugin helps on first contact instead of asking for setup.** Installs were
  far outpacing use. The skill only triggered when the user named Career Compass, told Claude
  to stop when the tools were missing (as they are in claude.ai chat, where many installs
  land), and asked for a full Career KB before doing anything. It now triggers on any
  job-search task, does the fit check, tailoring, interview prep, or offer review first and
  offers to save afterwards, and works from pasted text when the server is not running.
- **Four commands in the plugin:** `/career-compass:start`, `/career-compass:fit-check`,
  `/career-compass:interview-prep`, and `/career-compass:today`, so a new install has an
  obvious first thing to type.
- **The plugin's description leads with what it does for you** rather than how it stores data.

## 2.9.3 — 2026-09-26

### Fixed

- **A blank data-folder setting wrote career data into whatever folder the client started in.**
  `CAREER_DATA_PATH=""` (a plugin setting left empty, or an empty `env` block in a client
  config) slipped past `??` and `resolve("")` returned the process cwd. Empty and
  whitespace-only values now count as unset and fall back to `~/.career-compass`, and a real
  path is trimmed.
- **The update check reached npm without being asked.** `check_setup`'s `checkForUpdates`
  defaulted to true, and the directory plugin's skill runs `check_setup` on first contact, so
  a brand-new user's first conversation made a registry request PRIVACY.md said happens "only
  when you ask for it". It now defaults to false; Claude passes true when the user asks about
  updates.
- **`check_setup` recommended an unpinned `npx career-compass-mcp dashboard`,** which runs
  whatever is newest on npm rather than the release that printed it. It now prints
  `npx -y career-compass-mcp@<this version> dashboard`.
- **`install` registered a second copy of the server next to the directory plugin.** When
  `claude plugin list --json` shows the Career Compass plugin, Claude Code is left alone.

### Changed

- **A fresh install no longer shows a wall of ⚠️.** "Not a git repository" and "no
  applications yet" are ℹ️ tips, not warnings.
- **Privacy policy:** discloses that `harvest_evidence` reads the git history of a folder you
  name, and that the update check is off by default. The published page
  (benskamps.github.io/career-compass-mcp/privacy) was two versions behind PRIVACY.md and still
  said the software makes no outbound requests; it is regenerated from PRIVACY.md, and the
  privacy-claims test now reads it, so it can't drift silently again.
- **Directory plugin:** a **Career data folder** setting (`userConfig.data_path`, default
  `~/.career-compass`) replaces the README's advice to set an environment variable, which the
  directory scanner flags. The skill's dashboard command is pinned, and
  `plugin-bundle-truth.test.ts` fails on any unpinned `npx career-compass-mcp` in `plugin/`.
- README leads Install with the Claude directory. Removed a stale `NIGHT-NOTES` file and a
  README sentence citing a test that guards the frozen Next.js dashboard, not the shipped one.

## 2.9.2 — 2026-09-15

### Fixed

- **Five vulnerable packages were shipping to users, and the issue tracking them said they were
  not.** `@modelcontextprotocol/sdk` declares `hono`, `@hono/node-server`, `express`,
  `express-rate-limit` and `ajv` as production dependencies, so `hono`, `@hono/node-server`,
  `fast-uri`, `ip-address` and `qs` installed on every machine running this package. `npm why`
  reports a single chain and hides the second one; `npm ls --omit=dev --all` shows it. Severity
  was genuinely low — every one of those advisories needs a live HTTP server and this is a stdio
  server, so the code shipped but was never exercised — but low is not absent. The patched
  versions already sat inside the SDK's own ranges, so the fix is mostly a lockfile refresh:
  `hono` 4.12.30 → 4.13.8, `@hono/node-server` 1.19.14 → 2.1.1, `fast-uri` 3.1.3 → 3.1.8,
  `ip-address` 10.2.0 → 10.7.2, `qs` 6.15.3 → 6.16.0. `npm audit` now reports **0
  vulnerabilities**, dev included.
- **A write-claim leak in the test suite meant CI was green partly by luck.** The tools tests
  opened an MCP server each and closed only the client, so a finished test's in-flight work
  survived, followed `CAREER_DATA_PATH` into the next test's directory, and claimed it. The
  writer that ran next was correctly refused and the assertion reported only that two hashes
  matched. 22 test files now close what they open. No production code involved.

### Changed

- **`@modelcontextprotocol/sdk` 1.29 → 1.30.** Load-bearing rather than hygiene: 1.29 pinned
  `@hono/node-server` to `^1.19.9`, and 1.30 widens it to `^1.19.9 || ^2.0.5`, which is what
  admits the patched 2.x.
- **Published to npm through trusted publishing (OIDC).** No token is involved any more. npm is
  retiring tokens that bypass 2FA — account and package management went in August 2026, direct
  publishing goes around January 2027 — and a short-lived identity minted per workflow run has
  nothing to leak.
- **Build and test toolchain:** TypeScript 6 → 7 (with Next 16.2.1 → 16.3.5, which TypeScript 7
  requires — 7 drops the JS Compiler API that Next detects TypeScript by), `@types/node` 25 → 22
  to match the Node 22 the project is tested on, vitest 4 → 5, and
  `@modelcontextprotocol/inspector` 0.21 → 2.6. None of these reach the published package.

## 2.9.1 — 2026-09-05

### Fixed

- **`pipeline_view next_actions` under-counted "applied Nd ago" by a day between UTC midnight and
  local midnight.** 2.7.0's calendar-day fix was applied to `dateUpdated`, which is a full timestamp,
  not a date. Timestamps get timestamp arithmetic again; date-only fields keep the calendar-day
  logic. Found by a test that only failed in the evening, US time.
- **`install --dry-run` said "No Claude client was found" under two clients it had just listed.** A
  dry run that would configure a client has found one; the summary now says so and tells you to
  run it without `--dry-run` to write. Caught by the stranger install of 2.9.0.

## 2.9.0 — 2026-09-05

### Added — said and done

- **`npx -y career-compass-mcp install`.** Every install route still ended with a person opening a
  JSON file. One command now finds the Claude clients on the machine and wires each: Claude
  Desktop's config (backed up first, other servers untouched, Windows gets the `cmd /c npx` form
  it needs), Claude Code through its own `claude mcp add -s user`, and Cursor's `mcp.json`.
  Clients that are not installed are skipped and named. The report says what changed, what to
  restart, and the first sentence to say to Claude. Idempotent: run it twice and nothing is
  rewritten. `--dry-run` shows the plan and writes nothing; `--data <path>` sets your career
  folder in every entry; `--client desktop|code|cursor` limits it. A config that will not parse
  is left exactly as it was, with the fix named.

## 2.8.0 — 2026-09-05

### Added — the dashboard click that reaches Claude

- **`career-compass-mcp dashboard --ask-claude`.** Until now every dashboard button copied a
  prompt for you to paste into Claude — the one piece of friction the page could not remove
  on its own, because Claude Desktop has no door a web page can knock on. With Claude Code
  installed and this flag on, the buttons ask Claude directly: the lite server runs
  `claude -p` headless with this package as its only MCP server, and the answer streams into
  a panel on the page. Cards, next-action rows, and the toolbar all switch from "Copy" to
  "Ask Claude"; prompts with a `[paste posting]` slot keep copying, since Claude would only
  ask for the posting.
- **The panel** shows what Claude is reading (tool names as they run), the answer as it
  arrives, the cost of the turn, and a *Reload the board* button once Claude may have changed
  your files. Esc closes it; a copy button keeps the prompt yours if the bridge fails.
- **Guard rails.** Opt-in twice (the flag AND a `claude` binary on PATH); POST only from a
  loopback Origin with a per-process token; one ask at a time; the child is killed when the
  browser leaves. Claude Code runs with `--strict-mcp-config` (only this server),
  `--setting-sources project` from your data directory (none of your user hooks or other MCP
  servers), `--no-session-persistence`, and Bash/Edit/Write/Web tools disallowed. The bridge
  is off for the bundled `--sample` data, which is read-only by design.
- Without the flag, or without Claude Code, nothing changes: the buttons copy, as before.

## 2.7.0 — 2026-09-05

Productization pass: four phases drafted by Antigravity, validated and hardened here.
Every behaviour change below now has a test; the pass landed with only the prompt-count
test touched.

### Fixed

- **Corrupt-store reads surfaced as stack traces in the résumé and opportunity tools.**
  Both tools in `resume.ts` and both in `opportunity.ts` called `loadCareerData()` bare;
  they now go through `guardedRead()` like every other reader.
- **`tailor_resume` accepted `format: "academic"` and produced a standard résumé.** The
  academic structure (publications, grants, teaching, service) is now a real branch.
- **Subscribing to `career://pipeline/{id}` never notified.** A write to
  `applications.yaml` marked the aggregate URIs only; per-application subscriptions now
  fire too.
- **Validation failures in `pipeline_*` returned as successes.** Unknown id, bad status,
  refused transition, missing id and unknown action all carry `isError: true` now, so a
  host can tell a refusal from a result.
- **`pipeline_view next_actions` compared date-only fields as UTC timestamps.** Ported the
  calendar-day logic the lite dashboard already used; a follow-up due today is due today
  in every timezone. Ghosted applications are skipped, matching the dashboard.
- **`career-compass-mcp dashboard` only matched as the first argument.**
- **`CAREER_DATA_PATH=~/...` created a literal `~` directory.** Claude Desktop's env block
  never passes through a shell; the tilde is now expanded to the home directory.
- **`resume-tailor` prompt offered pages 1–2; the tool takes 1–4.** Aligned.

### Fixed — from the pre-publish stranger pass (drove the packed tarball over stdio as a first-time user)

- **The onboarding prompt taught the wrong field name.** `setup-career-kb` said experience takes
  "company, title, dates"; the schema wants `role`, `startDate`, `endDate` (`'present'` for a
  current job) and object achievements. A save built from the prompt's own words was refused
  on step 2. The prompt now uses the schema's names.
- **An empty pipeline read back as a table header over nothing.** `pipeline_view list` now says
  no applications are tracked and names `pipeline_add` (and `status: discovered`); a filter
  that matches nothing blames the filter. `next_actions` on an empty pipeline no longer says
  "your pipeline is up to date" — there is no pipeline.
- **Two spellings of one folder.** `check_setup` printed `CAREER_DATA_PATH` verbatim (mixed
  separators on Windows) while `tailor_resume` printed the same folder normalized.
  `getDataDir()` now resolves the path once, so every surface prints the same string.
- **The git tip was a bash-only `&&` chain** that fails in Windows PowerShell 5.1. Three plain
  lines now, like the other per-shell tips.
- **A bare `career-compass-mcp` in a terminal sat forever with no orientation.** When stdin is a
  TTY it now says the client launches this, points at `dashboard --sample`, and names Ctrl+C.
- **`--help` leaked "full if built" and "Next.js"** at the npm audience, who can have neither.
- **`pipeline_add` without a status silently recorded "applied".** The reply now says the
  status was defaulted and how to mark a role you have only found.

### Added

- **`setup-career-kb` prompt** — first-contact walkthrough that builds the Career KB in
  conversation, optionally from a pasted résumé. Seventh prompt.
- **Two-step empty state** in the lite dashboard: a Welcome screen when there is no Career
  KB yet, the pipeline-only empty state once there is.
- **Lite dashboard: per-card detail drawer** (follow-up, posting link, source, contacts,
  interview rounds, latest note), **clickable next actions** that copy a targeted prompt,
  a **company/role filter**, horizontal-scroll kanban under 700px, and keyboard/focus
  accessibility on every clickable element. A posting URL is only rendered as a link when
  it is http(s); anything else is shown as text.
- **`check_setup` git finding** — a `warn` with the init command when the data directory
  is not a git repository, `ok` when it is. Omitted, never misreported, when git is
  missing or fails for some other reason.
- **Lite dashboard polish on top of the pass.** Cards carry a chevron that turns when the
  drawer opens; the drawer leads with *days in stage*; the filter hugs the right of the
  toolbar, shows "N of M", re-counts every column badge, writes "No matches" into an
  emptied column, focuses on `/` and clears on Esc, and is not rendered on an empty
  pipeline; next-action rows reveal a copy hint on hover and focus.
- README: dashboard section describes the drawer and filter (it still said "clicking a
  card copies a prompt"); screenshots regenerated from 2.7.0; Zed config snippet; prompt
  table lists `setup-career-kb`.

## 2.6.1 — 2026-08-31

Documentation and distribution pass. No behaviour change in the server — the version
exists because the npm README is only republished with one.

### Fixed — copy truth

- **The README showed the wrong dashboard.** Four screenshots of the Next.js app led the
  dashboard section — the app that is frozen and ships to nobody. The two screenshots now
  embedded are the **lite** dashboard, the one in the npm package, captured fresh from
  2.6.0 (`npm run visuals`). The mcpb bundle stages what the README references, so it lost
  the four stale images too (3.75 MB → 3.66 MB).
- **`manifest.json` promised a view that does not exist.** `long_description` advertised
  "per-application detail" in the bundled dashboard; the lite dashboard has KPIs, a kanban
  by stage, next actions, and a stage-distribution chart, and no detail view. Same class of
  defect as the drag claim closed in 2.6.0, on the surface Claude Desktop shows a stranger
  before they install.
- **Dead link to the Releases page.** The upgrade section pointed Claude Desktop users at
  `/releases` for a `.mcpb` bundle, but no release had ever been published there — the link
  went to an empty page. Fixed from the other end: **this is the first tagged release, and
  it carries the `.mcpb`**, so the Claude Desktop extension route is real for the first
  time and is now documented as the short way to install.
- **`format_for_ats` listed six ATS targets; the tool takes eight** (SmartRecruiters and
  `generic` were missing).
- `career://journal` and `journal.yaml` were undocumented — the journal shipped as a
  resource in 2.6.0 but never reached the resource table or the directory diagram.

### Changed — install UX

- **Install is now the second thing you read**, not the fifth, with a per-client route:
  a one-line `claude mcp add` for Claude Code, the config-file path per OS for Claude
  Desktop, and the generic stdio shape for everything else. It previously offered a single
  hand-edited JSON block and named the wrong config file for Claude Code.
- **A no-install demo leads the page** — `npx -y career-compass-mcp dashboard --sample`
  was buried two-thirds down.
- The tool table is grouped by phase of a search (find → apply → track → interview →
  feed the KB → health) and marks each tool **Read** or **Write**, so it is clear up front
  which ones will ask for permission.
- Resource subscriptions are documented for the first time.
- Merged the two duplicate build sections and the two overlapping privacy sections.

### Added

- **`docs/architecture.md`** — six Mermaid diagrams of the shipped system for users rather
  than auditors: the system map, the path a posting takes from paste to offer, the
  application state machine, the first-run write sequence, the three-peers/subscription
  flow, and the write-claim path. All six validated through `mermaid-cli` and shaped to
  render legibly in a README-width column. The README keeps an ASCII system diagram and
  links out, because **npmjs.com does not render Mermaid** — verified against the `mermaid`
  package's own npm page, which shows six raw code blocks and zero diagrams.

## 2.6.0 — 2026-08-29

The architectural-gauntlet v2 release: a full remediation of the audit findings,
three logic holes found by re-reading the fixes, the Gate 7 product rulings, and
three new daily-ritual prompts. See `docs/architecture-audit.md` (§19, §20).

### Added

- **Three daily-ritual prompts** — `daily-review` (triage the pipeline into
  today's highest-leverage moves), `post-interview-debrief` (capture what an
  interview surfaced, then set up the next step), and `weekly-retro` (review the
  week's movement and journal signals into one durable takeaway). Prompts are the
  one surface every Claude client renders as a slash command.
- **`career://journal` resource** and a `journal.yaml → career://full` live-update
  mapping, so the journal — the section the product thesis says compounds over
  years — is finally addressable and dirties the aggregate resource.

### Fixed — data integrity

- **Dashboard lost update (P1).** The onboarding Server Actions read the profile
  *outside* the write lock and wrote it back inside, so two concurrent edits — or
  one racing an MCP write — silently reverted each other while both reported
  success. They now go through a new locked `mutateCareerSection` door (the mirror
  of `mutatePipeline`); reproduced 20/20 before, 0/20 after.
- **Stale-claim break could pick two winners (P1).** The cross-process write
  claim's break path deleted whatever file sat at the path, including a rival
  breaker's freshly-won claim. It now captures the stale claim by atomic rename,
  so exactly one breaker wins.
- **pid-reuse permanent wedge.** Checking liveness before the TTL meant a claim
  whose crashed holder's pid had been reused by an unrelated process would never
  break — a permanent wedge. A hard cap now breaks a claim past it regardless of
  liveness.

### Fixed — untrusted input

- **Prompt-injection fence extended to prompts (P1).** The prompt templates
  interpolated job-posting, notes, offer, and market-data text raw, while the
  structural test only scanned the tools. All of it is now fenced, the test scans
  prompts too, and a second bare site the audit missed (`interview.ts` market
  data) was caught and closed.

### Fixed — honest failures & surfaces

- Refused writes now surface as a sentence on every path — the read-only demo
  store (including via `capture_insight`), a held claim, or a corrupt file — rather
  than escaping as a raw transport error.
- Live-resource watchers survive a data directory being deleted and recreated: the
  Windows event storm is stopped, and a bounded recovery poll re-arms the watcher
  under a standing subscription.
- Analytics: the excitement-vs-outcome scatter used a categorical X axis (its
  domain silently ignored); it now uses numeric, stage-labelled axes. The aged
  store no longer claims "in play right now" over stale data.
- Copy truth: removed the README/CLI "drag to advance stages" claim (no drag
  exists), and the kanban empty state no longer names a `manage_pipeline` tool that
  does not exist.

### Changed — build & distribution

- CI now runs `build:dashboard` (with the standalone staging step the CLI depends
  on), not a bare `next build`, so a staging regression can't ship a stylesheet-less
  dashboard behind a green build.
- `PRIVACY.md` now ships in the npm tarball.
- The Next.js dashboard is **frozen as a spec quarry** (`dashboard/FROZEN.md`): the
  bundled lite dashboard is the maintained, shipped GUI. An in-Claude MCP App board
  is deferred — Claude renders MCP Apps only for remote HTTP connectors, not the
  local stdio/`.mcpb` transport this ships as.

## 2.5.1 and earlier

See git history (`dc823a4..`) and the seals in `personal-infra/seals/` for the
first gauntlet, its remediation (PRs #37/#38), and the visual pass.
