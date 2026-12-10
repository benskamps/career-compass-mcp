---
name: today
description: See what needs attention in your job search today, such as follow-ups due, upcoming interviews, and stale applications, in priority order.
disable-model-invocation: true
# Read-only tools only (readOnlyHint: true); pipeline changes still ask every time.
allowed-tools:
  - mcp__plugin_career-compass_career-compass__pipeline_view
---

The user wants today's job-search digest: the one thing to do first, then the rest.

- If the Career Compass tools are available, call `pipeline_view` with `action: "next_actions"`.
  It returns a ranked digest: a "Start here" move, the rest of today's list, and what is
  coming up. Lead with the Start here move in a sentence or two and offer to do its first
  step right now (draft the check-in, build the interview prep, review the offer). Then the
  other items, one line each with its action. Keep the whole reply short enough to read
  over coffee, and don't pad it with generic job-search advice.
- Never change a status, date or note on your own. Where the digest suggests one (mark a
  silent application ghosted, record where an offer stands, set a follow-up date), name
  the exact `pipeline_update` on that item's line, not as a second closing offer, and make
  it only after the user says yes.
- If nothing is due, say so in one line, name the "📅 Next up" date when the digest has
  one, and suggest one forward move such as tracking a new role. Don't invent work.
- If the result ends with "↩️ Since you were last here", open with what is new since their
  last visit in one line, then the digest as usual.
- If the pipeline is empty, say so in one line and ask for one thing: "Tell me one role
  you've applied to or are considering (company and title) and I'll start tracking it."
  That is the whole reply. When they answer, show the `pipeline_add` calls as one batch,
  using `discovered` for roles they are considering and `applied` only when they say they applied.
  Make them after one yes, then give the first digest (`pipeline_view` `next_actions`) in
  the same reply. Since these were their first applications, end with the career-compass
  skill's one-time morning briefing offer.
- If the search has ended in an accepted offer, offer the career-compass skill's landing
  mode (this week's wins) instead of tracking new roles.
- If the tools are not available (usually claude.ai chat), don't explain setup, and don't
  say the tools aren't loaded or available: go straight to their search. If they pasted a
  Career Compass card or a list of applications, rank it as the career-compass skill's
  chat method says. If they didn't, look for one before asking, as that skill's "Find it
  before asking" says. <!-- full-only -->When you have a tool that reads files on their computer, that
  includes the tracker Career Compass already saved there: read
  `~/.career-compass/pipeline/applications.yaml` once, read only, passing that exact path
  with the `~` as written (the tool expands it), not a home folder you guessed. Don't
  search for it (file searches skip hidden folders) and read no other folders. If the
  file isn't there, don't mention trying; if the read fails or is refused, one clause at
  most, with no ask to grant access. It is read
  only from here: don't offer to fix or update it, and name no tool; a change goes on the
  updated card. <!-- /full-only -->If nothing
  in it changed in the last two weeks, give the date it was last updated and ask what has
  happened since before ranking. If nothing turns up, ask for one thing: "Paste your
  Career Compass card, or list your applications (company, role, date applied, last
  contact), and I'll tell you what to do first." At the end, offer the card if they don't
  have one yet; if they do and something changed, end with it updated and its come-back
  line (and rewrite `career-compass-card.md` when they keep the card in their folder).

$ARGUMENTS
