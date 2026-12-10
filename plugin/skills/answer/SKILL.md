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
  and the saved narrative. If the KB is empty, ask for a résumé and pass it as `resume`. Without the tools
  (claude.ai chat), answer from the résumé they paste.
- **Each answer** in their voice, from facts in their history only, within its character
  limit. Show the count after it, like "(412/500)".
- **Eligibility is theirs to answer:** work authorization or sponsorship, relocation,
  salary expectation, start date or notice. Use their explicit answer or a saved narrative
  or profile value that answers the same question for the same jurisdiction. Otherwise
  use `[confirm: ...]`. Keep posted pay separate from their target, and notice from a start date.
- **"Years of experience with X":** use stated durations or dated periods of using X,
  counting overlapping periods once. A mention in a role does not establish use for its whole tenure.
  Without a supported duration, name any evidence of use and leave the number as
  `[confirm: ...]`. Never substitute zero, round up, or claim a requirement is met without evidence.
- End with the placeholder footer when there are any: "2 things to confirm before
  sending: salary expectation, start date."
- When they fill in a narrative answer (why they're leaving, a gap, work authorization),
  offer to save it verbatim to `narrative` so the next form reuses it.

$ARGUMENTS
