// Two things Claude does with what is saved, and the page's own checks on both:
//   notices  what several jobs have in common, for Today. Every notice names the jobs it came from.
//   history  a pasted résumé turned into the saved history, line by line, nothing reworded.
// No calls and no saving here: prompts out, checked results back.
(function (root) {
root.CCInsight = ({ str, isObj, objs, fence, TRUTH, AFTER }) => {
const CLOSED = ["rejected", "withdrawn", "ghosted"];
const flat = (t) => String(t || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// ─── What Claude notices ────────────────────────────────────────────────────
/** What the notices are drawn from: the facts kept with each job, under short ids, newest 60 jobs. */
function facts(apps, workOf, readFit, journal) {
  const list = [...apps].sort((a, b) => String(b.dateUpdated || "").localeCompare(String(a.dateUpdated || ""))).slice(0, 60), ids = {};
  const jobs = list.map((a, i) => {
    ids["j" + (i + 1)] = a.id; const w = workOf(a.id), f = w?.fit ? readFit(w.fit) : null;
    const x = { id: "j" + (i + 1), company: str(a.company, 80), role: str(a.role, 100), stage: a.status, applied: a.dateApplied, source: str(a.source, 60),
      fit: f?.v, missing: f?.ms.filter((m) => m.status !== "meets").map((m) => str(m.req, 120)), gaps: f?.gs.map((g) => str(g.gap, 120)),
      rounds: (a.interviewRounds || []).slice(-5).map((r) => ({ type: r.type, date: r.date, outcome: str(r.outcome, 160) })), notes: (a.notes || []).slice(-3).map((n) => str(n, 200)) };
    return Object.fromEntries(Object.entries(x).filter(([, v]) => v && (!Array.isArray(v) || v.length)));
  });
  const learned = (journal || []).slice(-30).map((e) => ({ type: e.type, date: String(e.date || "").slice(0, 10), company: str(e.company, 80), note: str(e.summary, 240) }));
  const text = JSON.stringify({ jobs, learned });
  let h = 5381; for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return { text, ids, sig: h.toString(36) };
}
const noticePrompt = (f, today, no) => `You are Career Compass. Look across one person's whole job search and say what a sharp, kind friend would notice that they can't see one job at a time.

${TRUTH}
- Every notice needs at least two jobs that show it. List them by id. If nothing real shows up, return an empty list: silence is better than filler.
- Say what the facts show, never a cause they don't. A pattern is a reason to look, not a verdict on the person.
- Don't count jobs or give percentages in your words: the page shows which jobs you mean.
- Leave out what a calendar already says: follow-ups due, deadlines, jobs gone quiet, next interviews.
- title: the pattern in one plain sentence, at most 14 words, to "you". why: what in those jobs shows it, at most 30 words. next: one thing to do about it, at most 18 words.
- At most 3, the most useful first. Today is ${today}.
${no.length ? `- They said these weren't useful, so don't say them again in any words:\n${fence(no.map((x) => "  - " + x).join("\n"))}\n` : ""}
The JSON shape: {"notices":[{"title":"","why":"","next":"","jobs":["j1","j2"]}]}

<transcript>
${fence(f.text)}
</transcript>

${AFTER}`;
/** Claude's answer, keeping only notices that point at two or more real jobs. Null when it isn't one. */
function readNotices(r, ids, no = []) {
  if (!isObj(r) || !Array.isArray(r.notices)) return null;
  const said = new Set(no.map(flat));
  return objs(r.notices).map((n) => ({ t: str(n.title, 160), w: str(n.why, 300), n: str(n.next, 200), jobs: [...new Set((Array.isArray(n.jobs) ? n.jobs : []).filter((j) => typeof j === "string" && Object.hasOwn(ids, j)).map((j) => ids[j]))] }))
    .filter((n) => n.t && n.w && n.jobs.length > 1 && !said.has(flat(n.t))).slice(0, 3);
}
/** The saved copy, with anything that isn't in shape left out. */
function loaded(x) {
  const o = isObj(x) ? x : {}, strs = (a) => (Array.isArray(a) ? a.filter((s) => typeof s === "string") : []);
  return { at: str(o.at, 40), sig: str(o.sig, 20), off: o.off === true, no: strs(o.no).slice(-10), items: objs(o.items).filter((n) => typeof n.t === "string" && typeof n.w === "string").map((n) => ({ t: n.t, w: n.w, n: str(n.n, 200), jobs: strs(n.jobs) })).slice(0, 3) };
}

// ─── A résumé into saved history ────────────────────────────────────────────
const historyPrompt = (resume) => `Copy this résumé into fields, so the person never has to paste it again.

${TRUTH}
- Copy, never reword: every bullet, title, company, date and degree exactly as written. Keep every job and every bullet, in order. Don't merge, shorten or improve anything.
- Leave a field "" when the résumé doesn't state it. Don't write [confirm] notes here.
- summary: only if the résumé has a summary paragraph, copied. skills: only ones it lists as skills.
- start and end: as written. Use "present" when the job is current.

The JSON shape: {"name":"","email":"","phone":"","location":"","linkedIn":"","summary":"","jobs":[{"role":"","company":"","location":"","start":"","end":"","bullets":[""]}],"skills":[""],"education":[{"degree":"","institution":"","date":""}]}

<resume>
${resume}
</resume>

${AFTER}`;
/** The copy held against the résumé: what isn't there isn't kept. Null when no job survives. */
function readHistory(r, source) {
  if (!isObj(r)) return null;
  const text = ` ${flat(source)} `, words = new Set(text.split(" ")); let left = 0;
  const raw = String(source).toLowerCase(), there = (t) => !!flat(t) && (!/[+#]/.test(t) || raw.includes(String(t).toLowerCase())) && text.includes(` ${flat(t)} `);
  // A line broken by the file's layout still counts when all its numbers and nearly all its words are there.
  const near = (t) => { const w = flat(t).split(" ").filter(Boolean); return there(t) || (w.length > 3 && w.every((x) => !/\d/.test(x) || words.has(x)) && w.filter((x) => words.has(x)).length / w.length >= 0.9); };
  const keep = (v, max, ok = there) => { const t = str(v, max); if (!t) return ""; if (ok(t)) return t; left++; return ""; };
  const end = (v) => (/^(present|current|now|today)$/i.test(str(v, 40)) ? "present" : keep(v, 40));
  const experience = objs(r.jobs).slice(0, 30).map((j) => { const was = left, x = { role: keep(j.role, 160), company: keep(j.company, 160), ...(keep(j.location, 120) ? { location: str(j.location, 120) } : {}), startDate: keep(j.start, 40), endDate: end(j.end),
    achievements: (Array.isArray(j.bullets) ? j.bullets : []).slice(0, 30).map((b) => keep(b, 1200, near)).filter(Boolean).map((metric) => ({ metric, context: "", impact: "" })) }; if (x.role && x.company) return x; left = was + 1; return null; }).filter(Boolean);
  if (!experience.length) return null;
  const profile = { name: keep(r.name, 120), summary: keep(r.summary, 1500, near) };
  for (const k of ["email", "phone", "location", "linkedIn"]) { const v = keep(r[k], 200); if (v) profile[k] = v; }
  const skills = [...new Set((Array.isArray(r.skills) ? r.skills : []).slice(0, 80).map((s) => keep(s, 80)).filter(Boolean))].map((name) => ({ name, category: "Skills" }));
  const education = objs(r.education).slice(0, 12).map((e) => ({ degree: keep(e.degree, 160), institution: keep(e.institution, 160), date: keep(e.date, 40) })).filter((e) => e.degree && e.institution);
  return { career: { profile, experience, ...(skills.length ? { skills } : {}), ...(education.length ? { education } : {}) }, left };
}
return { CLOSED, facts, noticePrompt, readNotices, loaded, historyPrompt, readHistory };
};
if (typeof module !== "undefined" && module.exports) module.exports = root.CCInsight;
})(typeof window !== "undefined" ? window : globalThis);
