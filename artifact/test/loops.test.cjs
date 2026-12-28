// The next-step rules: node artifact/test/loops.test.cjs
const fs = require("fs"), path = require("path"), assert = require("assert");
const m = { exports: {} }; new Function("module", fs.readFileSync(path.join(__dirname, "../src/loops.js"), "utf8"))(m);
const L = m.exports, now = new Date(2026, 11, 28, 12); // a Monday
const day = (n) => { const d = new Date(2026, 11, 28 + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const app = (x) => ({ id: "a", company: "Lumen", role: "PM", status: "discovered", dateDiscovered: day(0), dateUpdated: "2026-12-28T12:00:00", interviewRounds: [], ...x });
const at = (x, f) => L.step(app(x), f, now), acts = (s) => s.acts.map((a) => a.label);
const T = [
  ["a new job: check the fit", () => assert.match(at({}).title, /fit/)],
  ["a job saved a week ago can be dropped", () => assert(acts(at({ dateDiscovered: day(-9) })).includes("Drop it"))],
  ["fit known: write the résumé", () => assert.equal(at({}, { fit: "strong" }).acts[0].do, "write")],
  ["a long shot can be let go", () => assert.equal(at({}, { fit: "long shot" }).acts[1].args.status, "withdrawn")],
  ["a held line comes before applying", () => assert.match(at({}, { fit: "strong", cv: "check" }).title, /Check one line/)],
  ["résumé ready: asks if they applied, dates it, sets a workday follow-up, keeps the file name", () => assert.deepEqual(at({}, { fit: "strong", cv: "ready", file: "r.docx" }).acts[0].args, { status: "applied", dateApplied: day(0), followUpDue: day(7), tailoredResumeVersion: "r.docx" })],
  ["three quiet months are one question, near the top; two stay separate", () => {
    const old = (n) => Array.from({ length: n }, (_, i) => app({ id: "q" + i, status: "applied", dateApplied: day(-40), dateDiscovered: day(-40), dateUpdated: day(-40) })), week = Array.from({ length: 5 }, (_, i) => app({ id: "w" + i, status: "applied", dateApplied: day(-9), dateDiscovered: day(-9), dateUpdated: day(-9) }));
    const three = L.plan([...week, ...old(3)], undefined, now).loops; assert.equal(three.length, 6); assert.deepEqual([three[2].id, three[2].ids.length], [L.STALE, 3]);
    assert.equal(L.plan(old(2), undefined, now).loops.length, 2); }],
  ["just applied: nothing to do", () => assert.equal(at({ status: "applied", dateApplied: day(-2) }).kind, "wait")],
  ["a week of silence: asks if they replied; nothing yet drafts a follow-up and moves the date", () => { const x = at({ status: "applied", dateApplied: day(-7) }); assert.match(x.title, /Heard anything/); assert.equal(x.acts[1].draft, true); assert.equal(x.acts[1].args.followUpDue, day(7)); }],
  ["a future follow-up date means wait", () => assert.equal(at({ status: "applied", dateApplied: day(-12), followUpDue: day(3) }).kind, "wait")],
  ["a month of silence: nudge or close", () => assert.equal(at({ status: "applied", dateApplied: day(-40) }).acts[1].args.status, "ghosted")],
  ["an interview tomorrow leads everything", () => assert.equal(at({ status: "interviewing", interviewRounds: [{ type: "panel", date: day(1) }] }).score, 100)],
  ["yesterday's interview asks how it went", () => assert.match(at({ status: "interviewing", interviewRounds: [{ type: "phone_screen", date: day(-1) }] }).title, /How did the Lumen interview go/)],
  ["an answered interview isn't asked about again", () => assert.doesNotMatch(at({ status: "interviewing", interviewRounds: [{ type: "panel", date: day(-1), outcome: "ok" }] }).title, /How did/)],
  ["a saved debrief closes that question", () => assert.doesNotMatch(at({ status: "interviewing", interviewRounds: [{ type: "panel", date: day(-1) }] }, { debriefed: true }).title, /How did/)],
  ["a job put off comes back later", () => assert.equal(at({ followUpDue: day(3) }, { fit: "strong", cv: "ready" }).kind, "wait")],
  ["dates read as people say them", () => { assert.match(at({ status: "offer", offer: { expiresDate: day(2) } }).title, /by Wednesday/); assert.match(at({ status: "applied", dateApplied: day(-2) }).why, /It comes back here on (Monday|Jan 4)/); }],
  ["still waiting puts the question away", () => assert.equal(at({ status: "interviewing", followUpDue: day(5), interviewRounds: [{ type: "panel", date: day(-1) }] }).kind, "wait")],
  ["an offer due in two days is urgent", () => assert.equal(at({ status: "offer", offer: { expiresDate: day(2) } }).score, 97)],
  ["a passed deadline asks where it landed", () => assert.equal(at({ status: "offer", offer: { expiresDate: day(-1) } }).kind, "loop")],
  ["an offer without a deadline asks for one", () => assert(acts(at({ status: "offer" })).includes("Add the deadline"))],
  ["closed jobs ask nothing", () => assert.equal(at({ status: "rejected" }), null)],
  ["every saved stage has a phase", () => ["discovered", "applied", "screening", "interviewing", "offer", "negotiating", "accepted", "rejected", "withdrawn", "ghosted"].forEach((s) => assert(L.PHASES.some((p) => p[2].includes(s)), s))],
  ["damaged dates don't throw or claim a number of days", () => assert.doesNotMatch(at({ status: "applied", dateApplied: "soon", dateUpdated: "x", followUpDue: "?" }).why, /NaN/)],
  ["the plan puts one job first and never lists it twice", () => { const p = L.plan([app({ id: "1" }), app({ id: "2", status: "offer", offer: { expiresDate: day(1) } }), app({ id: "3", status: "applied", dateApplied: day(-8) })], undefined, now); assert.equal(p.lead.id, "2"); assert.deepEqual([p.loops, p.later].map((x) => x.map((y) => y.id)), [["3"], ["1"]]); }],
  ["a small step gives way to questions", () => { const p = L.plan([app({ id: "1" }), app({ id: "3", status: "applied", dateApplied: day(-8) })], undefined, now); assert.equal(p.lead, null); assert.equal(p.later[0].id, "1"); }],
];
let bad = 0; for (const [n, f] of T) { try { f(); console.log("PASS " + n); } catch (e) { bad++; console.log("FAIL " + n + ": " + e.message.split("\n")[0]); } }
process.exitCode = bad ? 1 : 0;
