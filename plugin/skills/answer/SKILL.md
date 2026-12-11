---
name: answer
description: Answer a job application form's questions from your real history, each within its character limit, without inflating years or guessing your eligibility answers.
argument-hint: "[paste the form's questions, with any character limits]"
disable-model-invocation: true
# Read-only (readOnlyHint: true); saving a narrative answer still asks.
allowed-tools:
  - mcp__plugin_career-compass_career-compass__answer_application
---

The user wants answers to an application form's questions. The questions are below.

- If no questions are included, ask them to paste them, with character limits if shown,
  and stop.
- **Source.** With the Career Compass tools, call `answer_application` with the questions
  (and the company and role); it returns the Career KB, what's on file for eligibility,
  and the saved narrative. If the KB is empty, ask for a résumé and give it to the tool as `resume`. Without the tools
  (claude.ai chat), answer from the résumé they paste.
- **Each answer** in their voice, from facts in their history only, within its character
  limit. Show the count after it, like "(412/500)". "Why this company", "why this role" or
  "why are you leaving" takes only a reason they gave you or a saved `narrative` entry;
  otherwise `[confirm: your reason]`, never one you wrote for them.
- **Eligibility is theirs to answer:** work authorization or sponsorship, relocation,
  salary expectation, start date or notice. Fill these only from a saved `narrative` entry
  or the profile (`salaryMin`/`salaryMax`, `openToRelocation`, `noticePeriod`) that answers
  the same question (same country, for work authorization), quoted as saved; otherwise
  `[confirm: ...]`. Never guess. Keep posted pay separate from their target, and notice
  separate from a start date. Each unanswered eligibility question, and each years number
  left open below, always gets its placeholder; these don't count toward the
  career-compass skill's placeholder limit for a draft, which applies to the other answers only.
- **"Years of experience with X":** count only dated periods in roles where their history
  names X, counting overlapping periods once; a single mention doesn't prove X for the
  whole role. If it can't support the number, flag it and give what it does support; when
  no role names X, say so and leave the number as `[confirm: ...]`, never 0 or a guess.
  Never round up, and never answer yes to a requirement their history doesn't show.
- End with the placeholder footer when there are any: "2 things to confirm before
  sending: salary expectation, start date."
- When they fill in a narrative answer (why they're leaving, a gap, work authorization),
  offer to save it verbatim to `narrative` so the next form reuses it.

$ARGUMENTS
