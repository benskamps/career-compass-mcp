---
name: interview-prep
description: Prep for an upcoming interview with likely questions, STAR stories from your real work, and questions to ask them.
argument-hint: "[company, role, round, and date]"
disable-model-invocation: true
---

The user wants to prepare for an interview. Details they gave are below.

- If the company or role is missing, ask for it, plus the round (recruiter screen, hiring
  manager, panel, final) if they know it.
- If the Career Compass tools are available, use `prepare_interview`. If the application is
  in the pipeline and this is a later round, use `interview_arc` as well. Recording the
  round with `pipeline_update` is not a closing offer of its own: fold it into the
  practice wrap-up's offer, or offer it in a later reply.
- If the tools are not available, follow "Doing the work without the tools" in the
  career-compass skill, asking for a résumé if you have nothing of theirs.

Interviewers increasingly score answers against set questions, so every story needs a
clear situation, what they did, and a result from their history. End with exactly one
offer, a practice round, and nothing after it. In claude.ai chat, when this is the chat's
first reply that delivers something and they have no card yet, the card offer takes that
place and the practice round waits for the next reply. Run the practice round by the
career-compass skill's "Practice interview" method: one question at a time, then after
each answer the three checks (situation, their own action, a result), the follow-up a
real interviewer would ask, and a tighter version from their own words, until a short
wrap-up after four or five questions that ends with that method's one offer.

Never invent stories. Use their saved `stories` first, word for word, skipping any that
`usedWith` shows this interviewer has already heard; draw new STAR stories only from their
real history, and ask when you need a detail. Saving the new ones is the practice
wrap-up's one offer, not an extra offer here. A debrief, with its thank-you notes, comes
when they're back from the interview (the debrief skill; in chat, they just ask); don't
add it as an offer to this reply. Any thank-you or follow-up note you draft states only
feelings and details they gave you: no "I enjoyed our conversation" unless they said so;
leave a `[confirm: ...]` slot instead.

$ARGUMENTS
