// Run from /tmp with Playwright after npm run build:artifact and cp artifact/dist/index.html /tmp/cch/index.html.
// Cached "not found" must never save over the account; two tabs must not revert each other; import validates.
const { chromium } = require("playwright");
const SEED = { "data/users/u1/cc-data": { v: { career: {}, pipeline: { lastUpdated: "2026-12-01T00:00:00Z", applications: [{ id: "a1", company: "AcmeCorp", role: "PM", status: "applied", dateApplied: "2026-12-01", dateUpdated: "2026-12-01T00:00:00Z" }] }, journal: [], card: "CARD" }, rev: 3 } };
const initDb = ({ seed, cacheMiss }) => {
  // Shared across tabs through localStorage of a fixed origin is not possible on file://, so one page hosts the "server" in window.opener-less way: use BroadcastChannel.
  const ch = new BroadcastChannel("mockdb");
  const mem = JSON.parse(localStorage.getItem("__mockdb") || "null") || seed; window.__mem = mem;
  const subs = {}; let missLeft = cacheMiss ? 1 : 0;
  const save = () => localStorage.setItem("__mockdb", JSON.stringify(mem));
  const fire = (path) => (subs[path] || []).forEach((f) => f(snap(path, false)));
  const snap = (path, fromCache) => ({ exists: path in mem, data: () => mem[path], metadata: { fromCache, hasPendingWrites: false } });
  ch.onmessage = (e) => { mem[e.data.path] = e.data.v; if (e.data.v === null) delete mem[e.data.path]; fire(e.data.path); };
  const doc = (path) => ({
    get: async () => { if (path.endsWith("cc-data") && missLeft) { missLeft--; return { exists: false, data: () => undefined, metadata: { fromCache: true } }; } return snap(path, false); },
    set: async (v) => { mem[path] = JSON.parse(JSON.stringify(v)); save(); ch.postMessage({ path, v: mem[path] }); fire(path); },
    delete: async () => { delete mem[path]; save(); ch.postMessage({ path, v: null }); fire(path); },
    onSnapshot: (fn) => { (subs[path] ||= []).push(fn); setTimeout(() => fn(snap(path, false)), 300); return () => { subs[path] = subs[path].filter((f) => f !== fn); }; },
  });
  window.claude = { use: async (n) => ({ sample: null, db: { collection: (c) => ({ doc: (k) => doc(c + "/" + k), get: async () => ({ docs: Object.keys(mem).filter((k) => k.startsWith(c + "/")).map((k) => ({ id: k.split("/").pop() })) }) }), doc: (k) => doc(k) }, user: { id: async () => "u1" } })[n] ?? null };
};
const apps = (p) => p.evaluate(() => (window.__mem["data/users/u1/cc-data"]?.v?.pipeline?.applications || []).map((a) => a.company));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); let fail = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
  const open = async (cacheMiss) => { const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); await p.addInitScript(initDb, { seed: SEED, cacheMiss }); await p.goto("http://127.0.0.1:8765/index.html"); await p.waitForTimeout(1800); return p; };
  const srv = require("http").createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end(require("fs").readFileSync("/tmp/cch/index.html")); }).listen(8765);
  // 1. cached miss on first read: account must survive, board shows the server's data
  let A = await open(true);
  await A.click('nav.tabs [data-v="board"]'); await A.waitForTimeout(400);
  ok(/AcmeCorp/.test(await A.textContent("#v-board")), "cached miss: board still shows the account's role (server answer taken)");
  await A.click("#addRoleBtn").catch(() => {}); 
  ok(JSON.stringify(await apps(A)) === '["AcmeCorp"]', "cached miss: account untouched: " + JSON.stringify(await apps(A)));
  // 2. two tabs: tab B open, tab A adds a role via the app's own Add form, B must not revert it
  const B = await open(false);
  await A.evaluate(async () => { /* add through the server like the Add form */ });
  await A.click('nav.tabs [data-v="board"]');
  const added = await A.evaluate(async () => { const f = document.querySelector("#addRoleBtn") || [...document.querySelectorAll("button")].find((x) => /Add a role/.test(x.textContent)); f.click(); await new Promise((r) => setTimeout(r, 200)); document.querySelector("#aCo").value = "TabACo"; document.querySelector("#aRole").value = "PM"; const save = [...document.querySelectorAll("button")].find((x) => /^Add to board$/i.test(x.textContent.trim())); save?.click(); return !!save; });
  await A.waitForTimeout(1500);
  ok(added && (await apps(A)).includes("TabACo"), "tab A's added role is saved: " + JSON.stringify(await apps(A)));
  await B.waitForTimeout(800);
  await B.click('nav.tabs [data-v="board"]'); await B.waitForTimeout(300);
  ok(/TabACo/.test(await B.textContent("#v-board")), "tab B picked up tab A's role without a reload");
  // B now makes its own change: must keep A's role
  await B.evaluate(() => { const x = [...document.querySelectorAll("button")].find((y) => /Add a role/.test(y.textContent)); x.click(); });
  await B.waitForTimeout(200);
  await B.evaluate(() => { document.querySelector("#aCo").value = "TabBCo"; document.querySelector("#aRole").value = "PM"; [...document.querySelectorAll("button")].find((x) => /^Add to board$/i.test(x.textContent.trim()))?.click(); });
  await B.waitForTimeout(1500);
  ok(JSON.stringify((await apps(B)).sort()) === JSON.stringify(["AcmeCorp", "TabACo", "TabBCo"]), "after B's change the account has all three: " + JSON.stringify(await apps(B)));
  // 3. bad import changes nothing
  await B.click('nav.tabs [data-v="history"]'); await B.click("#importBtn"); await B.fill("#mText", JSON.stringify({ pipeline: { applications: "x" } })); await B.click("#mYes"); await B.waitForTimeout(1200);
  ok(JSON.stringify((await apps(B)).sort()) === JSON.stringify(["AcmeCorp", "TabACo", "TabBCo"]), "bad import changed nothing");
  console.log("ERRORS", errs, "\n" + fail + " failed"); srv.close(); await b.close();
})();
