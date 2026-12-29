// The résumé's own rules, without a page: node artifact/test/resume.test.cjs. Every person and company is invented.
const fs = require("fs"), path = require("path"); global.window = {};
eval(fs.readFileSync(path.join(__dirname, "../src/resume.js"), "utf8")); eval(fs.readFileSync(path.join(__dirname, "../src/findcore.js"), "utf8"));
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : ""), isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const R = window.CCResume({ esc: (s) => String(s), str, isObj, objs: (a) => (Array.isArray(a) ? a.filter(isObj) : []), fence: (s) => s, TRUTH: "", AFTER: "" });
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const cv = () => ({ name: "Pat Doe", contact: "", summary: { t: "Runs ferries." }, jobs: [{ role: "Ferry Supervisor", company: "Gullwing Lines", dates: "2018", lines: [{ t: "Led a crew of 31." }, { t: "Cut delays in half." }, { t: "Bought 9 boats.", x: "9?" }] }], more: [{ h: "Skills", lines: [{ t: "Radio" }] }], q: { t: "Cut delays in half.", q: "Did you lead that?" } });
let a = cv(), out = R.text(a);
ok(!/delays/.test(out) && !/9 boats/.test(out) && /crew of 31/.test(out), "a line Claude asks about stays out of the file, like a held one");
ok(/2 lines are left out of the file/.test(R.html(a)), "and the page counts both");
R.settle(a, true); R.settle(a, true); ok(/delays/.test(R.text(a)) && /9 boats/.test(R.text(a)) && !/left out of the file/.test(R.html(a)), "once checked, both are in");
a = cv(); R.reword(a, 1, "Captained 31 people."); R.reword(a, 0, "I run ferries."); const mine = R.own(a);
ok(mine.length === 2 && /Captained 31 people/.test(R.prompt("", "", { ms: [] }, mine)) && !/their_wording/.test(R.prompt("", "", { ms: [] })), "the person's wording is given to Claude to keep");
const b = R.restore({ name: "", contact: "", summary: { t: "New." }, jobs: [{ role: "Ferry Supervisor", company: "Gullwing Lines", dates: "", lines: [{ t: "Other." }] }], more: [] }, mine);
ok(b.summary.t === "I run ferries." && b.jobs[0].lines.some((l) => l.t === "Captained 31 people." && l.e), "and put back when the new version drops it");
const c = R.restore({ name: "", contact: "", summary: null, jobs: [{ role: "Ferry Supervisor", company: "Gullwing Lines", dates: "", lines: [{ t: "Captained 31 people", x: "31?" }] }], more: [] }, mine);
ok(c.jobs[0].lines.length === 1 && !c.jobs[0].lines[0].x, "without a second copy, and never held against them");
const one = "Pat Doe ran the harbor ferries at Gullwing Lines for six years. Led a crew of 31 across two routes and planned the whole timetable. Ran safety audits every quarter with no findings at all. Holds a U.S. radio license.";
const L = window.CCFindCore?.resumeLines(one) || globalThis.CCFindCore.resumeLines(one); ok(L.length >= 3 && L.some((x) => /^Led a crew of 31/.test(x)) && L.join(" ") === one, "a résumé pasted as one paragraph is quoted by the sentence");
