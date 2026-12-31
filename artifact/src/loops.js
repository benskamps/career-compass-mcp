// One next step per job, and the loops to close, worked out from what is saved.
// No Claude call and no writing happens here: each step names what the person can press.
// "set" answers are pipeline_update arguments; the page saves them only on a press.
//
// The waiting times match today-digest.ts (7 days after applying, 5 in screening, 7 after an
// interview, 30 before calling it quiet), so the page and the conversation never disagree.
(function (root) {
const DAY = 864e5;
const STALE = "quiet-jobs"; // stands in for a job id on the one question about all of them
const CLOSED = ["rejected", "withdrawn", "ghosted"];
/** The pipeline: five groups over the ten saved stages, which stay as they are. */
const PHASES = [["consider", "Deciding", ["discovered"]], ["applied", "Applied", ["applied"]], ["interview", "Talking", ["screening", "interviewing"]], ["decide", "Offer", ["offer", "negotiating"]], ["done", "Closed", ["accepted", ...CLOSED]]];
const phaseOf = (status) => (PHASES.find(([, , s]) => s.includes(status)) || PHASES[0])[0];
const local = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Days from today to a saved date: negative is past, NaN is unknown. */
function until(date, now) {
  const [y, m, d] = String(date || "").slice(0, 10).split("-").map(Number);
  return y && m && d ? Math.round((new Date(y, m - 1, d) - local(now)) / DAY) : NaN;
}
function workday(now, days) { const d = local(now); d.setDate(d.getDate() + days); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); return iso(d); }
const inDays = (n) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`);
/** Days since the last real contact: applied, a past round, or a stage change. */
function quietFor(a, now) {
  const start = a.status === "discovered" ? a.dateDiscovered : a.dateApplied || a.dateDiscovered;
  const past = [start, a.dateStatusChanged && iso(new Date(a.dateStatusChanged)), ...(a.interviewRounds || []).map((r) => r.date)].map((d) => -until(d, now)).filter((n) => n >= 0);
  if (!past.length && a.dateUpdated) past.push(Math.max(0, -until(iso(new Date(a.dateUpdated)), now)));
  return past.length ? Math.min(...past) : 0;
}
/** A saved date as people say it: today, Wednesday, Jan 14. */
function dayName(date, now) {
  const n = until(date, now), [y, m, d] = String(date).slice(0, 10).split("-").map(Number), at = new Date(y, m - 1, d);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : Math.abs(n) < 7 ? at.toLocaleDateString("en-US", { weekday: "long" }) : at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
/** An answer: pipeline_update arguments, and what the page says once they're saved. */
const set = (label, args, said, more) => ({ label, do: "set", args, said, ...more });
const go = (label, what) => ({ label, do: what });
/**
 * The step for one job. kind: "loop" is a question with its answers, "next" is the way forward,
 * "wait" needs nothing now. facts: { fit: verdict or "", cv: "" | "check" | "ready", file, debriefed }.
 */
function step(a, facts = {}, now = new Date()) {
  const s = (kind, score, title, why, acts) => ({ id: a.id, kind, score, title, why, acts });
  const co = a.company, today = iso(local(now)), quiet = quietFor(a, now), due = until(a.followUpDue, now), waiting = due > 0;
  const week = { followUpDue: workday(now, 7) }, soon = { followUpDue: workday(now, 3) };
  const back = (x) => `It comes back here ${/^\w+day$/.test(dayName(x.followUpDue, now)) || / \d/.test(dayName(x.followUpDue, now)) ? "on " : ""}${dayName(x.followUpDue, now)}.`;
  const no = (more) => set("They said no", { status: "rejected", ...more }, `${co} is closed. That one is done.`);
  const drop = (label) => set(label, { status: "withdrawn" }, `${co} is closed. It's under Jobs if you change your mind.`);
  const applied = (label) => set(label, { status: "applied", dateApplied: today, ...week, ...(facts.file ? { tailoredResumeVersion: facts.file } : {}) }, `${co}: sent. ${back(week)}`);
  const rounds = a.interviewRounds || [], next = rounds.map((r) => ({ ...r, d: until(r.date, now) })).filter((r) => r.d >= 0).sort((x, y) => x.d - y.d)[0];
  const phase = phaseOf(a.status);
  if (phase === "done") {
    if (a.status !== "accepted") return null;
    const d = -until(iso(new Date(a.dateStatusChanged || a.dateUpdated)), now);
    return d <= 14 ? s("next", 90, `You got the ${co} job.`, "Thank the people who helped, and step out of anything still open.", [go("Wrap up with Claude", "wrap")]) : null;
  }
  if (phase === "consider") {
    if (waiting) return s("wait", 5, "Nothing to do yet.", back(a), []);
    if (facts.cv === "check") return s("next", 62, `Check one line in your ${co} résumé.`, "It stays out of the file until you say it's true.", [go("Check it", "resume")]);
    if (facts.cv === "ready" && facts.cvNew) return s("next", 58, `Your ${co} résumé is ready.`, "Read it through, then send it yourself.", [go("Read it", "resume"), applied("I sent it")]);
    if (facts.cv === "ready") return s("loop", 56, `Did your ${co} résumé go out?`, "It's written and ready to send.", [applied("Yes, I sent it"), set("Not yet", soon, `${co} is still open. ${back(soon)}`), drop("I dropped it")]);
    if (facts.fit === "long shot") return s("next", 24, `${co} is a long shot.`, "Your fit check says so. Let it go, or apply knowing the odds.", [go("See why", "fit"), drop("Let it go")]);
    if (facts.fit) return s("next", 50, `Write your résumé for ${co}.`, facts.fit === "strong" ? "You're a strong fit. This is what stands between you and applying." : "It's a stretch, so the wording matters.", [go("Write my résumé", "write"), applied("I already applied")]);
    if (facts.first && quiet < 7) return s("next", 38, `Do the full check on ${co}.`, `A first look said: ${facts.first.toLowerCase()}.`, [go("Check my fit", "fit")]);
    return s("next", quiet >= 7 ? 40 : 35, `See if you fit ${co}.`, quiet >= 7 ? `You saved it ${quiet} days ago. Check it, or drop it.` : "Before you spend an evening on it.", [go("Check my fit", "fit"), ...(quiet >= 7 ? [drop("Drop it")] : [])]);
  }
  if (phase === "decide") {
    const d = until(a.offer?.expiresDate, now), rehearse = go("Rehearse the call", "offer");
    if (d < 0 && waiting) return s("wait", 5, "Nothing to do yet.", back(a), []);
    if (d < 0) return s("loop", 92, `Where did the ${co} offer land?`, `They needed an answer ${inDays(d)}.`, [set("I said yes", { status: "accepted" }, `You got it. ${co} is done.`), set("I said no", { status: "withdrawn" }, `${co} is closed. That one is done.`), set("Still talking", soon, `Noted. ${back(soon)}`)]);
    if (Number.isNaN(d)) return s("next", 75, `Ask ${co} when they need an answer.`, "No deadline is saved with this offer yet.", [go("Add the deadline", "deadline"), rehearse]);
    return s("next", d <= 3 ? 97 : 75, `${co} needs an answer ${d > 1 ? "by " : ""}${dayName(a.offer.expiresDate, now)}.`, "Say your counter out loud before the real call.", [rehearse, go("Weigh the offer", "weigh")]);
  }
  // Applied, screening, interviewing.
  if (next) return s("next", next.d <= 1 ? 100 : next.d <= 7 ? 70 : 15, `Your ${co} interview is ${next.d > 1 ? "on " : ""}${dayName(next.date, now)}.`, next.d <= 1 ? "Ten minutes out loud beats another hour of reading." : "Practice early, while there's time to fix an answer.", [go("Practice it", "practice"), go(facts.prep ? "Open my prep sheet" : "Prep sheet", "prep")]);
  const nudge = set("Nothing yet", week, `${co}: here's a follow-up to send. ${back(week)}`, { draft: true });
  const replied = set("They replied", a.status === "applied" ? { status: "screening" } : { ...week, notes: `They replied ${today}.` }, `Good news. ${co} is under Talking.`);
  // Only the last round logged can take an outcome, so only it is asked about.
  const last = rounds.at(-1), ld = last ? until(last.date, now) : NaN;
  if (ld < 0 && !last.outcome && !facts.debriefed && !waiting) return s("loop", ld >= -2 ? 85 : 62, `How did the ${co} interview go?`, `It was ${inDays(ld)}.${ld >= -2 ? " A thank-you today still lands." : ""}`, [go("Tell Claude about it", "debrief"), set("I'm through", { status: "interviewing", roundOutcome: "Moved to the next round" }, `Through at ${co}. Add the next date when you have it.`), no({ roundOutcome: "Didn't move forward" }), set("Still waiting", week, `Noted. ${back(week)}`)]);
  if (quiet >= 30 && !waiting) return { ...s("loop", 45, `Still in it with ${co}?`, `It's been quiet for ${quiet} days.`, [{ ...nudge, label: "One last try" }, set("Close it", { status: "ghosted" }, `${co} is closed. One less thing to carry.`), replied]), stale: true };
  const limit = a.status === "screening" ? 5 : 7;
  if (due <= 0 || (quiet >= limit && !waiting)) return s("loop", due <= 0 ? 80 + Math.min(-due, 7) : 57, `Heard anything from ${co}?`, quiet ? `It's been quiet for ${plural(quiet)}.` : "You planned to check today.", [replied, nudge, no()]);
  return s("wait", 5, "Nothing to do yet.", `${a.status === "applied" ? `You applied ${quiet ? inDays(-quiet) : "today"}. ` : ""}${back({ followUpDue: waiting ? a.followUpDue : workday(now, Math.max(1, limit - quiet)) })}`, []);
}
const plural = (n) => `${n} day${n === 1 ? "" : "s"}`;
/**
 * Every open job's step, sorted into what Today shows. The headline is a step worth a headline:
 * with questions waiting, a small one ("see if you fit") goes under later instead.
 */
function plan(apps, factsOf = () => ({}), now = new Date()) {
  const bonus = { high: 3, low: -3 };
  const all = apps.map((a) => { const x = step(a, factsOf(a), now); return x && { ...x, app: a, score: x.score + (bonus[a.priority] || 0) }; }).filter(Boolean).sort((x, y) => y.score - x.score);
  const of = (k) => all.filter((x) => x.kind === k), next = of("next"), stale = all.filter((x) => x.stale), many = stale.length >= 3;
  // Three or more jobs quiet for a month are one question, not a pile of them.
  const loops = of("loop").filter((x) => !many || !x.stale);
  if (many) loops.splice(2, 0, { // early enough to be seen: one press clears the most
     id: STALE, ids: stale.map((x) => x.id), kind: "loop", score: 45, title: `Close the ${stale.length} jobs that have been quiet for a month?`, why: "They stay under Jobs, and you can reopen any of them.", acts: [go("Close them", "closeAll"), go("Let me pick", "pick")] });
  const lead = next[0] && (next[0].score >= 60 || !loops.length) ? next[0] : null;
  return { lead, loops, later: next.filter((x) => x !== lead), waiting: of("wait") };
}
const api = { PHASES, STALE, phaseOf, step, plan, quietFor, workday, dayName };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CCLoops = api;
})(typeof window !== "undefined" ? window : globalThis);
