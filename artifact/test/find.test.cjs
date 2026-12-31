// The rules behind Find jobs, on invented listings: node artifact/test/find.test.cjs
const fs = require("fs"), path = require("path"), assert = require("assert");
new Function(fs.readFileSync(path.join(__dirname, "../src/findcore.js"), "utf8"))(); const C = globalThis.CCFindCore;
let bad = 0; const test = (n, f) => { try { f(); console.log("PASS", n); } catch (e) { bad++; console.log("FAIL", n, e.message.split("\n")[0]); } };
const need = (yes) => ({ need: "x", proof: yes ? ["line"] : [] }), job = (o) => ({ title: "Harbor Planner", company: "Juniper Quay", pay: "", needs: [need(1), need(1), need(1), need(1)], ...o });
test("reads the top of a yearly pay range, however it is written", () => {
  for (const [p, n] of [["$90K to $110K plus equity", 110000], ["USD 84,000.00 - 96,900.00 per year", 96900], ["65000 - 70000", 70000], ["$84,000", 84000]]) assert.equal(C.topPay(p), n, p);
  for (const p of ["", "$80 to $95 an hour", "From $90,000", "$100K+", "$80,000 to $90,000, an estimate", "No pay found yet", "401k match"]) assert.equal(C.topPay(p), 0, p);
});
test("pay below the lowest is never a match, and a top equal to it is fine", () => {
  assert.equal(C.band(job({ full: true, proved: true, pay: "$80K to $90K" }), 100000), "low"); assert.equal(C.band(job({ full: true, proved: true, pay: "$80K to $100K" }), 100000), "strong"); assert.equal(C.band(job({ full: true, proved: true, pay: "$80K" }), ""), "strong");
});
test("Strong needs the full posting, a second check and nothing to check first", () => {
  assert.equal(C.band(job({})), "promising"); assert.equal(C.band(job({ full: true })), "promising"); assert.equal(C.band(job({ full: true, proved: true })), "strong"); assert.equal(C.band(job({ full: true, proved: true, watch: "Closed" })), "stretch");
});
test("a checked job ranks above a short listing with a higher score, and low pay comes last", () => {
  const a = job({ id: 1, full: true, proved: true, needs: [need(1), need(1), need(1), need(1), need(1), need(1), need(1), need(0)] }), b = job({ id: 2 }), c = job({ id: 3, full: true, proved: true, pay: "$50K" });
  assert.deepEqual([c, b, a].sort(C.rankFor([], 100000)).map((x) => x.id), [1, 2, 3]);
});
test("sorts by pay or date, with the silent ones last and ties by best match", () => {
  const j = [{ id: 1, pay: "$90K to $110K" }, { id: 2, pay: "", posted: "2026-12-20" }, { id: 3, pay: "From $120,000", posted: "2026-12-01" }, { id: 4, pay: "$70 an hour" }, { id: 5, pay: "401k match" }], by = (k) => [...j].sort(C.sortFor(k, (a, b) => a.id - b.id)).map((x) => x.id);
  assert.deepEqual(by("pay"), [4, 3, 1, 2, 5]); assert.deepEqual(by("new"), [2, 3, 1, 4, 5]); assert.deepEqual(by(""), [1, 2, 3, 4, 5]);
});
const zip = { status: "OK", results: [{ title: "Harbor Planner", company: "Juniper Quay", location: "Location not specified", is_remote: true, salary: { min_annual: 90000, max_annual: 99000, is_estimated: true }, days_ago: 2 }] };
test("finds the list wherever the answer holds it", () => {
  const prose = { type: "text", text: "Here are some jobs." };
  for (const r of [{ content: [{ type: "text", text: JSON.stringify(zip) }] }, { content: [prose], structuredContent: zip }, { content: [prose], payload: { result: zip } }, { content: [{ type: "text", text: "Found 1. " + JSON.stringify(zip) }] }]) { const g = C.openings("ZipRecruiter", r, new Date()); assert.equal(g.jobs.length, 1); assert.equal(g.odd, ""); assert.equal(g.jobs[0].location, ""); assert.match(g.jobs[0].pay, /an estimate$/); }
});
test("an empty list is empty, and an answer with no list says what it was", () => {
  assert.deepEqual(C.openings("ZipRecruiter", { content: [{ type: "text", text: JSON.stringify({ results: [] }) }] }), { jobs: [], odd: "" });
  assert.equal(C.openings("ZipRecruiter", { content: [{ type: "text", text: "No jobs found" }] }).odd, ""); assert.match(C.openings("ZipRecruiter", { content: [{ type: "text", text: "Please sign in" }] }).odd, /sign in/); assert.equal(C.openings("Dice", {}).odd, "an empty answer");
});
process.exitCode = bad ? 1 : 0;
