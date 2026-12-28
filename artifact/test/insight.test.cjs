// What Claude notices, and a résumé into history: the page's own checks. node artifact/test/insight.test.cjs
const fs = require("fs"), path = require("path"), assert = require("assert");
const m = { exports: {} }; new Function("module", fs.readFileSync(path.join(__dirname, "../src/insight.js"), "utf8"))(m);
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x), str = (v, n = 400) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const I = m.exports({ str, isObj, objs: (a) => (Array.isArray(a) ? a.filter(isObj) : []), fence: (t) => String(t).replace(/<\/?(resume|transcript)/gi, "<x"), TRUTH: "", AFTER: "" });
const ids = { j1: "a", j2: "b", j3: "c" }, N = (x) => ({ title: "T", why: "W", next: "", jobs: ["j1", "j2"], ...x }), read = (list, no) => I.readNotices({ notices: list }, ids, no);
const CV = "Sam Doe\nsam@x.com · Austin, TX\nSenior C++ Engineer, MedFlow, Jan 2020 – Present\n• Cut intake time 40% across 14\n  clinics\n• Led a team of 9\nSkills: SQL, C++\nBSc Biology, UT Austin, 2012";
const R = (x) => I.readHistory({ name: "Sam Doe", email: "sam@x.com", jobs: [{ role: "Senior C++ Engineer", company: "MedFlow", start: "Jan 2020", end: "present", bullets: ["Cut intake time 40% across 14 clinics", "Led a team of 9"] }], skills: ["SQL", "C++"], education: [{ degree: "BSc Biology", institution: "UT Austin", date: "2012" }], ...x }, CV);
const job = (x) => R({ jobs: [{ role: "Senior C++ Engineer", company: "MedFlow", start: "Jan 2020", end: "", bullets: [], ...x }] });
const T = [
  ["a notice needs two real jobs", () => { assert.equal(read([N({ jobs: ["j1"] })]).length, 0); assert.equal(read([N({ jobs: ["j1", "j1"] })]).length, 0); assert.equal(read([N({ jobs: ["j1", "j99", "constructor"] })]).length, 0); assert.deepEqual(read([N({})])[0].jobs, ["a", "b"]); }],
  ["three at most", () => assert.equal(read([1, 2, 3, 4].map((i) => N({ title: "T" + i }))).length, 3)],
  ["one they turned down stays away", () => assert.equal(read([N({ title: "Same gap!" })], ["same gap"]).length, 0)],
  ["not an answer is null, nothing to say is an empty list", () => { assert.equal(I.readNotices({}, ids), null); assert.deepEqual(read([]), []); }],
  ["bad saved data loads as nothing", () => { assert.deepEqual(I.loaded("x").items, []); assert.deepEqual(I.loaded({ items: [{ t: 1 }, { t: "a", w: "b", jobs: "x" }], no: [1, "k"] }), { at: "", sig: "", off: false, no: ["k"], items: [{ t: "a", w: "b", n: "", jobs: [] }] }); }],
  ["the fingerprint follows the jobs", () => { const a = [{ id: "a", company: "X", role: "Y", status: "applied" }], f = (l) => I.facts(l, () => null, () => null, []).sig; assert.equal(f(a), f(a)); assert.notEqual(f(a), f([{ ...a[0], status: "rejected" }])); }],
  ["a résumé copied whole", () => { const { career: c, left } = R({}); assert.equal(left, 0); assert.equal(c.experience[0].achievements.length, 2); assert.equal(c.experience[0].endDate, "present"); assert.equal(c.profile.email, "sam@x.com"); assert.deepEqual(c.skills.map((s) => s.name), ["SQL", "C++"]); assert.equal(c.education.length, 1); }],
  ["an employer that isn't there: that job is dropped", () => assert.equal(job({ company: "Google" }), null)],
  ["a changed number is dropped", () => { const r = job({ bullets: ["Cut intake time 45% across 14 clinics", "Led a team of 9"] }); assert.equal(r.career.experience[0].achievements.length, 1); assert.equal(r.left, 1); }],
  ["an invented line is dropped", () => assert.equal(job({ bullets: ["Won a national award for leadership"] }).career.experience[0].achievements.length, 0)],
  ["C isn't C++, and a made-up email isn't kept", () => { assert.equal(R({ skills: ["C#"] }).career.skills, undefined); assert.equal(R({ email: "sam@y.com" }).career.profile.email, undefined); }],
];
let bad = 0;
for (const [n, f] of T) { try { f(); console.log("PASS " + n); } catch (e) { bad++; console.log("FAIL " + n + ": " + e.message.split("\n")[0]); } }
process.exitCode = bad ? 1 : 0;
