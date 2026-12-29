// The picture of proof in Marked up and Briefing: node artifact/test/signs.test.cjs
const fs = require("fs"), path = require("path"), assert = require("assert");
const m = { exports: {} }; new Function("module", fs.readFileSync(path.join(__dirname, "../looks/signs/signs.js"), "utf8"))(m);
const looks = ["marked", "briefing"].map((k) => m.exports.make(k)), n = (h, re) => (h.match(re) || []).length;
const J = (id, asks, x = {}) => ({ id, name: "Company " + id, note: "Applied", short: asks ? 0 : null, href: "#job/" + id, asks, asking: false, ...x }), A = (yes, no) => [...Array(yes).fill({ t: "Yes", s: "meets" }), ...Array(no).fill({ t: "No", s: "missing" })];
const T = [
  ["one mark per must-have, proven and not", () => looks.forEach((L) => { const h = L.mark(A(3, 1)); assert.equal(n(h, /class="meets"/g), 3); assert.equal(n(h, /class="missing"/g), 1); })],
  ["a job never checked shows blanks and says so", () => { const h = looks[0].draw([J("a", null)], { lead: "a" }); assert.equal(n(h, /class="blank"/g), 3); assert(!/class="(hl|gapt)"/.test(h)); looks.forEach((L) => assert(/hasn't been checked/.test(L.draw([J("a", null)], { lead: "a" })))); }],
  ["the most proven come first, seven at most", () => looks.forEach((L) => { const h = L.after(Array.from({ length: 45 }, (_, i) => J("m" + i, A(i % 5, 4 - (i % 5))))); assert.equal(n(h, /<li>/g), 7); assert(/39 more/.test(h) && h.indexOf("4 of 4") < h.indexOf("39 more")); })],
  ["one job needs no list", () => looks.forEach((L) => assert.equal(L.after([J("a", A(1, 0))]), ""))],
  ["markup in names and must-haves stays text", () => looks.forEach((L) => assert(!/<img/.test(L.draw([J("a", [{ t: "<img src=x>", s: "missing" }], { name: "<img src=y>" }), J("b", null, { name: "<img>" })], { lead: "a" }) + L.after([J("a", null, { name: "<img>" }), J("b", null)]))))],
  ["the sample has nothing to press", () => looks.forEach((L) => assert(!/href=/.test(L.draw([J("a", A(3, 1))], { sample: true }))))],
];
let bad = 0;
for (const [t, f] of T) { try { f(); console.log("PASS " + t); } catch (e) { bad++; console.log("FAIL " + t + ": " + e.message.split("\n")[0]); } }
process.exitCode = bad ? 1 : 0;
