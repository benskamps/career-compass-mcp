---
title: Privacy Policy — Career Compass MCP
permalink: /privacy
---

# Privacy Policy — Career Compass MCP

**Last updated:** 2026-12-30
**Applies to:** the `career-compass-mcp` MCP server, its bundled local dashboard, and the
Career Compass plugin's skills in every Claude app, and the Career Compass app page, all versions.

---

## The short version

Career Compass runs entirely on your own computer. It has no server and no account. Your
career history and job pipeline are plain YAML files in a directory you choose. Nothing is
uploaded, and there is nothing for us to collect, store, sell, or hand over — because your
data never reaches us in the first place.

The server makes no network requests of its own. Commands you run yourself with `npx`,
such as the dashboard command `check_setup` prints, download the package from npm, and
nothing about you is sent. Details under [Updates](#updates).

In claude.ai chat (web, desktop and mobile) only the plugin's skills load, as instructions
to Claude. The server does not run there, so Career Compass stores nothing and sends
nothing. Details under [In claude.ai chat](#in-claudeai-chat).

The Career Compass app (https://claude.ai/artifact/Hb7n1y5mGbPC7kFw4x8GVM) runs the same tools in a page inside Claude, with nothing to
install. What you save there is kept under your own Claude account, in a private area for
each person, and the app keeps no usage counts.
Details under [In the Career Compass app](#in-the-career-compass-app).

---

## What data the software handles

Career Compass reads and writes the career information *you* give it:

- **Career knowledge base** — name, contact details, work history, skills, education,
  projects, testimonials, and a dated journal of your own notes.
- **Job pipeline** — the roles you're tracking, their status, salary ranges you record,
  recruiter and hiring-manager contact details you enter, interview dates, and your notes.
- **Text you paste in** — job postings, emails, offer letters, performance reviews, and
  similar documents you hand to a tool.
- **Git history of a project folder you name** — only when you ask `harvest_evidence` to
  look at one. It reads that folder's commit history locally (commit authors, dates, and
  which files each commit touched) to report what you measurably did there. It writes
  nothing, anywhere, and sends nothing.

## Where it is stored

In a single directory on your machine: a `.career-compass` folder in your home folder by default, or the folder named by the
`CAREER_DATA_PATH` environment variable when it is set. Files are ordinary YAML you can open, edit, back up,
or delete with any text editor. While a write is in progress the folder also briefly holds a
`.write-claim` file naming the process doing the writing, so a second Career Compass process
(a dashboard, or a server registered in two clients) refuses rather than overwriting it. It is
deleted when the write finishes, contains no personal data, and is safe to remove by hand.
Each write also leaves a timestamped `.bak` copy of the
previous version in the same directory. Only the newest 5 `.bak` files per data file are
kept; older ones are deleted automatically on the next write. Backups you make by hand are
never touched.

The folder also holds `.visits.json`: when you last used Career Compass, which items on your
daily list you had already been shown, and the last few companies you worked on (a fit
check, a tailored résumé). It is how a return visit can open with what changed while you
were away. Every tool updates it, read-only ones included; it holds no career history,
stays in the folder, is readable only by you, and is never sent anywhere. Deleting it costs
nothing but that note.

**We never receive this data.** There is no Career Compass account, no cloud sync, no
backup service, and no telemetry or analytics of any kind. The server makes no requests
to the internet on its own.

## Updates

Career Compass never checks for updates over the network. `check_setup` reports the
version you have installed and how a newer one reaches you: the Claude plugin updates
through the Claude directory, and a setup made with `npx` or `install` updates when you
run `npx -y career-compass-mcp@latest install` yourself. Versions up to 2.13.1 could ask
the public npm registry for the latest version number when you asked about updates; that
request is gone.

Career Compass runs nothing on a schedule. Any schedule, such as a morning briefing, is
one you create yourself in your own Claude app; it runs locally on your computer and only
reads.

Separately, `check_setup` also checks whether your local dashboard is running by requesting
`http://127.0.0.1:<port>/`. That is a loopback request to your own machine; it never
reaches the network.

## Who else sees it

Career Compass is an MCP server, so it answers a client you connect it to — normally Claude
Code, or Cowork on your computer. When you ask Claude to tailor a resume or prep an interview, the
relevant parts of your career data are passed to that client, and from there to the model
provider under **their** privacy policy, not this one:

- Anthropic's privacy policy: https://www.anthropic.com/legal/privacy

That is the only path by which your data leaves your machine, it happens because you asked
for it, and it is governed by the terms of whichever client and model provider you chose.
Career Compass itself sends none of your data anywhere.

The bundled local dashboard (`career-compass-mcp dashboard`) serves pages from
`127.0.0.1` on your own machine, renders them with no external assets, and makes no
network calls. Starting it means running it, usually with `npx`, which downloads the
package from the npm registry.

If you start the dashboard with `--ask-claude`, its buttons run Claude Code on your
computer. Claude Code sends the Career KB content it reads to Anthropic, under your own
Claude account and billing, like any other Claude Code session. It is off unless you pass
the flag, and read-only unless you start it with `--ask-claude-writes`.

## In claude.ai chat

The Career Compass plugin is also offered in claude.ai chat on the web, desktop and mobile.
There, only its skills load: plain-text instructions that tell Claude how to do a fit
check, tailor a résumé, or prep an interview from what you paste into the conversation. The
MCP server above does not run in chat, so:

- nothing is written to your computer or anywhere else by Career Compass, and nothing
  carries over between chats;
- Career Compass makes no network requests;
- what you paste, and Claude's replies, are part of your Claude conversation, handled by
  Anthropic under its privacy policy (https://www.anthropic.com/legal/privacy) exactly as
  any other chat is. We never see it.

## In the Career Compass app

Career Compass also runs as a page inside Claude, at https://claude.ai/artifact/Hb7n1y5mGbPC7kFw4x8GVM, with nothing to install.
There:

- the same tools run in your browser tab. What you save (your career history, your
  applications and the app's conversation) is stored by Claude's artifact storage under your
  own Claude account, in a per-person area that the app's owner can't open from their side. Like any web
  page, a later version of the page's code could read what the page can read; your own copy
  (below) puts that code under your control. If that
  storage is unavailable, the page keeps it in your browser's local storage instead. With
  each job you keep, the app also saves its posting, fit check, résumé and prep sheet. The
  conversation is saved only if you choose to keep it. "Delete everything" in the app clears
  all of it, the conversation included;
- when you ask for something, the page sends your request, the saved data it needs, and
  Career Compass's instructions to Claude under your own account. That is handled by
  Anthropic under its privacy policy (https://www.anthropic.com/legal/privacy), like any
  other use of Claude. We never see it;
- with three or more jobs saved, the app asks Claude to look across them for patterns, at most
  once a day and only when something changed. You can turn that off on the Today page;
- if you have connected Gmail, Google Calendar or Microsoft 365 in Claude and allow the page
  to use them, it searches and reads messages and events to find replies and interviews. It
  does not send mail or change your calendar;
- if you use Set me up, it looks for your résumé only in the places you tick, and only when you
  press Find my résumé: your profile on Indeed or ZipRecruiter, files you own in Google Drive and
  files you can open in OneDrive that are named résumé or CV, and résumés attached to mail you sent. Mail and OneDrive
  start unticked. If you choose a folder on your computer, your browser opens its files on the page,
  and only the text of up to 8 that look like a résumé leaves it. The text goes to Claude to tell whose it is and to copy it into your history,
  and it is saved only when you press Build my history;
- if you give it a link, or a job title and company, to look up, that goes to Claude's web search
  and the job sites you have connected, without the link's tracking tags and never with your
  history;
- if you use Find jobs, it searches only the places you tick, and only when you press Find. The
  job sites you have connected in Claude (Indeed, Dice, ZipRecruiter) and Claude's web search
  get the job titles, places, employers and filters being searched for, never your history.
  Gmail or Outlook is read there only if you tick it. What it finds lasts for the visit unless
  you choose to have it remembered with your other saved data;
- if you turn on the daily search under Find jobs, the app adds one scheduled task to your own Claude,
  once Claude has your approval. It runs once a day while the page is closed and searches the job sites
  you have connected and the web. It gets your job titles, place, pay and other filters, and the names of jobs
  to skip, never your history, and it does not read your email. Its instructions and what it finds are
  saved with your other data in your Claude account. You can turn it off there at any time, and Delete everything
  removes it;
- if you turn on watching for replies on the Today page, then when you open the app, and at most every four
  hours, it searches your connected Gmail or Outlook for the employers you applied to. Messages that name
  them go to Claude, which says what each one is. The app saves one quoted sentence from each reply and which messages it
  has read, not the messages. It can move a job to a later stage, which you can undo, and it never sends or
  changes mail;
- if you use your own copy of the app (Claude's "Make your own" or "Duplicate"), the copy and
  everything it saves sit only in your own Claude account. The original's
  owner sees none of it;
- the app keeps no usage counts or telemetry of any kind;
- besides Claude, when you attach or download a file the page loads PDF and Word libraries
  from public CDNs (cdnjs and jsDelivr). Its fonts are part of the page. Those
  sites see an ordinary file request from your browser, not your data.

## Untrusted text

Job postings, emails, and documents you paste in are third-party content. Career Compass
wraps them in a clearly-marked, nonce-delimited block before they reach the model, so text
inside them is presented as quoted evidence rather than as instructions. This reduces the
risk that a malicious posting can direct the model to act against you, but no such measure
is absolute. Treat pasted content from unknown sources with the same care you would apply
anywhere else.

## Data retention

Your files stay on your disk until you delete them. The one exception is backups: only the
newest 5 `.bak` files per data file are kept, and older ones are deleted automatically.
There is no retention period on our side because we hold nothing. To remove everything, delete your `CAREER_DATA_PATH`
directory (including the `.bak` files, `.visits.json` and any leftover `.write-claim`) and uninstall the package.

## Third-party sharing

None. We do not share, sell, rent, or disclose your data, because we never receive it.
There are no advertisers, analytics providers, data brokers, or subprocessors involved.

## Children

Career Compass is a job-search tool intended for adults in the workforce and is not
directed at children under 13.

## Changes to this policy

Changes are published in this file in the public repository, with the date at the top
updated. The version history is visible in git.

## Contact

- **Issues and questions:** https://github.com/benskamps/career-compass-mcp/issues
- **Maintainer:** Benjamin Schippers — https://github.com/benskamps
