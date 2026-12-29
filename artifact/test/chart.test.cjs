// The Charted look's chart: node artifact/test/chart.test.cjs
const fs = require("fs"), path = require("path"), assert = require("assert");
const m = { exports: {} }; new Function("module", fs.readFileSync(path.join(__dirname, "../looks/charted/chart.js"), "utf8"))(m); const C = m.exports;
const J = (id, short, x = {}) => ({ id, name: "Company " + id, note: "Applied", short, ready: false, href: "#job/" + id, ...x });
const sheets = (jobs, o) => C.draw(jobs, o).split('<div class="sheetmap ').slice(1), names = (h) => (h.match(/class="port/g) || []).length, dots = (h) => (h.match(/r="4.5"/g) || []).length;
const T = [
  ["five ordinary jobs are all named on desktop", () => { for (let k = 0; k < 40; k++) assert.equal(names(sheets([J("a" + k, 0), J("b" + k, 0), J("c" + k, 1), J("d" + k, 2), J("e" + k, 0)], { lead: "a" + k })[0]), 5, "set " + k); }],
  ["the headline's job is named at every size, wherever it is", () => { for (let k = 0; k < 30; k++) for (const s of [0, 1, 2, 3, null]) for (const h of sheets([J("L" + k, s), ...Array.from({ length: 45 }, (_, i) => J("m" + i, i % 4))], { lead: "L" + k })) assert(/lead-port/.test(h) && /class="course"/.test(h)); }],
  ["45 jobs: names stop at the limit, the rest are dots", () => { const [w, m, s] = sheets(Array.from({ length: 45 }, (_, i) => J("m" + i, i % 4)), { lead: "m0" }); assert(names(w) <= 8 && names(m) <= 6 && names(s) <= 4 && dots(w) >= 30); }],
  ["the same jobs give the same chart", () => assert.equal(C.draw([J("a", 1), J("b", 0)], { lead: "a" }), C.draw([J("a", 1), J("b", 0)], { lead: "a" }))],
  ["markup in a name stays text", () => assert(!/<img/.test(C.draw([J("a", 0, { name: "<img src=x>" })], {})))],
  ["the sample has nothing to press", () => assert(!/href=/.test(C.draw([J("a", 0)], { sample: true })))],
];
let bad = 0;
for (const [n, f] of T) { try { f(); console.log("PASS " + n); } catch (e) { bad++; console.log("FAIL " + n + ": " + e.message.split("\n")[0]); } }
process.exitCode = bad ? 1 : 0;
