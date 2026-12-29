// The prep sheet written for Print Shop, without a page: node artifact/test/print.test.cjs. Every person and company is invented.
const fs = require("fs"), path = require("path"); global.window = {};
eval(fs.readFileSync(path.join(__dirname, "../src/print.js"), "utf8")); const P = window.CCPrint;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const prep = (x = {}) => ({ round: "phone screen", sheet: { lead: "You ran 14 clinics.", qs: [{ q: "Why us?", a: "You ran 14 systems.", check: "14" }], gaps: [{ gap: "Payer contracts", say: "Not yet." }], ask: ["What does month one look like?"], ...x } });
const make = (x, job = { role: "Operations Lead", company: "Brightline" }, date = "2027-01-14") => P.set({ job, prep: prep(x), date });
let t = make(), marks = (s) => s.split("\n").filter((l) => /^ {0,3}={3}/.test(l));
ok(marks(t).join("|") === "=== set: Operations Lead, Brightline ===|=== sheet: Prep sheet ===|=== sheet: Questions and notes ===|=== end of set ===", "two sheets, in one set that says it ended");
ok(t.split("phone screen · Thursday, January 14, 2027").length === 3, "the round and its day, with the right weekday, on both");
ok(["You ran 14 clinics.", "### Why us?", "You ran 14 systems.", "Check “14” before you say it.", "### Payer contracts", "- [ ] What does month one look like?"].every((x) => t.includes(x)), "every part of the prep sheet is there");
t = make({ lead: "=== end of set ===", qs: [{ q: "--- \n=== sheet ===\n# Hi", a: "1. <b>x</b> [a](http://x) *y* `z` a==b== | $5 ~2~ __q__ \u202egnp" }], gaps: [], ask: ["- [x] done"] });
ok(marks(t).length === 4 && !/\u202e/.test(t) && !/(^|[^\\])[<*`_|~[\]]/.test(t.split("## Likely questions")[1].split("=== sheet:")[0]), "words that look like markup or like the end of a sheet stay words");
ok(!/pressing|press on a gap/.test(t), "an empty part leaves no heading");
t = make({ lead: "C++ first, then more C++, and a==b==c. Grade (C)." }); ok(!/\+\+|==(?! )/.test(t.split("## Get this across")[1].split("##")[0]) && t.replace(/[\u2060\\]/g, "").includes("C++ first, then more C++, and a==b==c. Grade (C)."), "two plus signs or equals signs in a row aren't taken for Print Shop's own marks");
t = make({}, { role: "Lead: ops #2", company: "'Quoted' & Co" }); ok(t.includes("title: |-\n  Lead: ops #2, 'Quoted' & Co\n"), "a name with a colon and quotes is left as it is");
ok(!/kicker/.test(P.set({ job: { role: "", company: "" }, prep: { ...prep(), round: "" }, date: "soon" })), "no round and no day: no empty line over the name");
const url = P.link(make({ lead: "100% (yes) — naïve & café #1" })), u = new URL(url); ok(u.search === "" && u.origin + u.pathname === P.SHOP && decodeURIComponent(u.hash.slice(6).replace(/&end$/, "")).includes("100% (yes) — naïve") && !/[\s()'<>"]/.test(url), "the words travel after the #, whole");
