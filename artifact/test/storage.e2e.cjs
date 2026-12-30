// Cached "not found" must never save over the account; two tabs must not revert each other; import validates.
const { chromium } = require("playwright");
const SEED = { "data/users/u1/cc-data": { v: { career: {}, pipeline: { lastUpdated: "2026-12-01T00:00:00Z", applications: [{ id: "a1", company: "AcmeCorp", role: "PM", status: "applied", dateApplied: "2026-12-01", dateUpdated: "2026-12-01T00:00:00Z" }] }, journal: [], card: "CARD" }, rev: 3 } };
const initDb = ({ seed, cacheMiss, snapDelay }) => {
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
    onSnapshot: (fn) => { (subs[path] ||= []).push(fn); setTimeout(() => fn(snap(path, false)), snapDelay || 300); return () => { subs[path] = subs[path].filter((f) => f !== fn); }; },
  });
  window.claude = { use: async (n) => ({ sample: null, db: { collection: (c) => ({ doc: (k) => doc(c + "/" + k), get: async () => ({ docs: Object.keys(mem).filter((k) => k.startsWith(c + "/")).map((k) => ({ id: k.split("/").pop() })) }) }), doc: (k) => doc(k) }, user: { id: async () => "u1" } })[n] ?? null };
};
const apps = (p) => p.evaluate(() => (window.__mem["data/users/u1/cc-data"]?.v?.pipeline?.applications || []).map((a) => a.company));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); let fail = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
  const open = async (cacheMiss, snapDelay, seed = SEED, c = ctx) => { const p = await c.newPage(); p.on("pageerror", (e) => errs.push(String(e))); await p.addInitScript(initDb, { seed, cacheMiss, snapDelay }); await p.goto("http://127.0.0.1:8765/index.html"); await p.waitForTimeout(1800); return p; };
  const srv = require("http").createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end(require("fs").readFileSync(process.argv[2] || "/tmp/cch/index.html")); }).listen(8765);
  // 1. cached miss on first read: account must survive, board shows the server's data
  let A = await open(true);
  await A.click('.topnav [data-go="jobs"]'); await A.waitForTimeout(400);
  ok(/AcmeCorp/.test(await A.textContent("#v-jobs")), "cached miss: board still shows the account's role (server answer taken)");
  await A.click("#addRoleBtn").catch(() => {}); 
  ok(JSON.stringify(await apps(A)) === '["AcmeCorp"]', "cached miss: account untouched: " + JSON.stringify(await apps(A)));
  // 2. two tabs: tab B open, tab A adds a role via the app's own Add form, B must not revert it
  const B = await open(false);
  await A.evaluate(async () => { /* add through the server like the Add form */ });
  await A.click('.topnav [data-go="jobs"]');
  const added = await A.evaluate(async () => { const f = document.querySelector("#addRoleBtn") || [...document.querySelectorAll("button")].find((x) => /^Track a job without a check$/.test(x.textContent)); f.click(); await new Promise((r) => setTimeout(r, 200)); document.querySelector("#aCo").value = "TabACo"; document.querySelector("#aRole").value = "PM"; const save = [...document.querySelectorAll("button")].find((x) => /^Add it$/i.test(x.textContent.trim())); save?.click(); return !!save; });
  await A.waitForTimeout(1500);
  ok(added && (await apps(A)).includes("TabACo"), "tab A's added role is saved: " + JSON.stringify(await apps(A)));
  await B.waitForTimeout(800);
  await B.click('.topnav [data-go="jobs"]'); await B.waitForTimeout(300);
  ok(/TabACo/.test(await B.textContent("#v-jobs")), "tab B picked up tab A's role without a reload");
  // B now makes its own change: must keep A's role
  await B.evaluate(() => { const x = [...document.querySelectorAll("button")].find((y) => /^Track a job without a check$/.test(y.textContent)); x.click(); });
  await B.waitForTimeout(200);
  await B.evaluate(() => { document.querySelector("#aCo").value = "TabBCo"; document.querySelector("#aRole").value = "PM"; [...document.querySelectorAll("button")].find((x) => /^Add it$/i.test(x.textContent.trim()))?.click(); });
  await B.waitForTimeout(1500);
  ok(JSON.stringify((await apps(B)).sort()) === JSON.stringify(["AcmeCorp", "TabACo", "TabBCo"]), "after B's change the account has all three: " + JSON.stringify(await apps(B)));
  // 3. bad import changes nothing
  await B.click('.topnav [data-go="you"]'); await B.setInputFiles("#fileIn", []); const [ch] = await Promise.all([B.waitForEvent("filechooser"), B.click("#pvImport")]); await ch.setFiles({ name: "mine.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ pipeline: { applications: "x" } })) }); await B.click("#mYes"); await B.waitForTimeout(1200);
  ok(JSON.stringify((await apps(B)).sort()) === JSON.stringify(["AcmeCorp", "TabACo", "TabBCo"]), "bad import changed nothing");
  // 4. reload after another tab's save (same rev, other tab's id): no false toast, no conflict, and a role added
  //    before that first snapshot lands is still saved
  const OLD = { "data/users/u1/cc-data": { ...SEED["data/users/u1/cc-data"], by: "oldtab" } };
  const c2 = await b.newContext();
  const R = await open(false, 2500, OLD, c2);
  await R.click('.topnav [data-go="jobs"]');
  await R.evaluate(() => { [...document.querySelectorAll("button")].find((y) => /^Track a job without a check$/.test(y.textContent)).click(); });
  await R.waitForTimeout(200);
  await R.evaluate(() => { document.querySelector("#aCo").value = "ReloadCo"; document.querySelector("#aRole").value = "PM"; [...document.querySelectorAll("button")].find((x) => /^Add it$/i.test(x.textContent.trim()))?.click(); });
  await R.waitForTimeout(3500);
  const body = await R.innerText("body");
  ok(!/another tab or device/.test(body), "reload: no 'another tab' toast or conflict");
  ok(JSON.stringify((await apps(R)).sort()) === JSON.stringify(["AcmeCorp", "ReloadCo"]), "reload: role added before first snapshot is saved: " + JSON.stringify(await apps(R)));
  ok(typeof (await R.evaluate(() => window.__mem["data/users/u1/cc-data"].rev)) === "number", "rev is a number after save");
  // 5. new user: first save writes a numeric rev
  const c3 = await b.newContext();
  const N = await open(false, 300, {}, c3);
  await N.click('.topnav [data-go="jobs"]');
  await N.evaluate(() => { [...document.querySelectorAll("button")].find((y) => /^Track a job without a check$/.test(y.textContent)).click(); });
  await N.waitForTimeout(200);
  await N.evaluate(() => { document.querySelector("#aCo").value = "NewCo"; document.querySelector("#aRole").value = "PM"; [...document.querySelectorAll("button")].find((x) => /^Add it$/i.test(x.textContent.trim()))?.click(); });
  await N.waitForTimeout(2000);
  ok((await N.evaluate(() => window.__mem["data/users/u1/cc-data"]?.rev)) === 1, "new user: first save writes rev 1: " + (await N.evaluate(() => window.__mem["data/users/u1/cc-data"]?.rev)));
  // 6. a card saved under an earlier version (no Keep it, source "made") survives the next save
  const CARDSEED = { "data/users/u1/cc-data": { ...SEED["data/users/u1/cc-data"], v: { ...SEED["data/users/u1/cc-data"].v, card: { text: "Career Compass card · updated 2026-12-01\nMe: PM", source: "made", at: "2026-12-01T00:00:00Z" } } } };
  const c4 = await b.newContext();
  const K = await open(false, 300, CARDSEED, c4);
  await K.click('.topnav [data-go="jobs"]');
  await K.evaluate(() => { [...document.querySelectorAll("button")].find((y) => /^Track a job without a check$/.test(y.textContent)).click(); });
  await K.waitForTimeout(200);
  await K.evaluate(() => { document.querySelector("#aCo").value = "CardCo"; document.querySelector("#aRole").value = "PM"; [...document.querySelectorAll("button")].find((x) => /^Add it$/i.test(x.textContent.trim()))?.click(); });
  await K.waitForTimeout(2000);
  const kc = await K.evaluate(() => window.__mem["data/users/u1/cc-data"]?.v?.card);
  ok(kc && /Me: PM/.test(kc.text) && (await apps(K)).includes("CardCo"), "existing saved card kept after the next save: " + JSON.stringify(kc && kc.text));
  // 7. a legacy plain-string card migrates as a card, not dropped
  const LEG = { "data/users/u1/cc-pipeline": { v: { lastUpdated: "2026-11-01T00:00:00Z", applications: [] } }, "data/users/u1/cc-card": { v: "Career Compass card · updated 2026-11-01\nMe: Legacy PM" } };
  const c5 = await b.newContext();
  const L = await open(false, 300, LEG, c5);
  await L.waitForTimeout(2500);
  const lc = await L.evaluate(() => window.__mem["data/users/u1/cc-data"]?.v?.card);
  ok(lc && /Legacy PM/.test(lc.text), "legacy string card migrated and kept: " + JSON.stringify(lc));
  await L.click('.topnav [data-go="you"]'); await L.waitForTimeout(300);
  ok(/Legacy PM/.test(await L.innerText("#cardView")), "legacy card shows under Your card");
  console.log("ERRORS", errs, "\n" + fail + " failed"); srv.close(); await b.close();
})();
