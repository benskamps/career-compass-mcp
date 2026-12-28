// A card already in storage is never dropped by a later save, whether it is a legacy
// cc-card string or a card an older build saved without the Keep ask. New cards made by
// Claude still wait for Keep it.
//   node artifact/test/card-migrate.e2e.cjs "$PWD/artifact/dist/index.html"
const { chromium } = require("playwright");
const path = require("path");
let fails = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) { fails++; process.exitCode = 1; } };
const U = "data/users/u1/";
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (seed) => {
    const p = await b.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript((s) => { window.__seedDocs = s; }, seed);
    await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") });
    await p.goto("file://" + process.argv[2]); await p.waitForTimeout(1200); return p;
  };
  const card = (p) => p.evaluate((k) => window.__docs.get(k)?.v?.card ?? null, U + "cc-data");
  const addRole = (p, co) => p.evaluate(async (co) => {
    document.querySelector('.topnav [data-go="jobs"]')?.click(); await new Promise((r) => setTimeout(r, 200));
    const f = document.querySelector("#addRoleBtn") || [...document.querySelectorAll("button")].find((x) => /^Track a job without a check$/.test(x.textContent)); f?.click();
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector("#aCo").value = co; document.querySelector("#aRole").value = "PM";
    [...document.querySelectorAll("button")].find((x) => /^Add it$/i.test(x.textContent.trim()))?.click();
    await new Promise((r) => setTimeout(r, 1500));
  }, co);

  // 1. Legacy per-section docs with a plain-string cc-card: migration keeps the card.
  let p = await open({ [U + "cc-career"]: { v: { profile: { name: "Jane" } } }, [U + "cc-card"]: { v: "Career Compass card\nMe: Senior PM" } });
  await p.waitForTimeout(800);
  let c = await card(p);
  ok(c && /Me: Senior PM/.test(c.text), "legacy string card survives the migration: " + JSON.stringify(c));
  ok(!(await p.evaluate((k) => window.__docs.has(k), U + "cc-card")), "legacy cc-card doc folded away");
  await addRole(p, "LegacyCo");
  c = await card(p); ok(c && /Me: Senior PM/.test(c.text), "legacy card still there after a later save");
  await p.close();

  // 2. cc-data from an older build: a Claude-made card, no Keep choice recorded.
  p = await open({ [U + "cc-data"]: { rev: 1, v: { career: { profile: { name: "Jane" } }, pipeline: { lastUpdated: "2026-12-01T00:00:00Z", applications: [{ id: "a1", company: "AcmeCorp", role: "PM", status: "applied", dateApplied: "2026-12-01", dateUpdated: "2026-12-01T00:00:00Z" }] }, journal: [], card: { text: "Career Compass card\nMe: Made earlier", source: "made", at: "2026-12-01T10:00:00Z" } } } });
  await addRole(p, "OldBuildCo");
  const apps = await p.evaluate((k) => (window.__docs.get(k)?.v?.pipeline?.applications || []).map((a) => a.company), U + "cc-data");
  ok(apps.includes("OldBuildCo"), "the later save happened: " + JSON.stringify(apps));
  c = await card(p); ok(c && /Made earlier/.test(c.text), "older build's made card kept on the next save: " + JSON.stringify(c));
  await p.close();

  // 3. A new card made by Claude that isn't kept leaves the stored card in place.
  p = await open({ [U + "cc-data"]: { rev: 1, v: { career: { profile: { name: "Jane" } }, pipeline: { lastUpdated: "2026-12-01T00:00:00Z", applications: [] }, journal: [], card: { text: "Career Compass card\nMe: Stored one", source: "made", at: "2026-12-01T10:00:00Z" } } } });
  await p.evaluate(() => { window.__script.push({ text: "Here it is:\n\n```\nCareer Compass card\nMe: Brand new one\n```" }); document.querySelector("#input").value = "make my card"; document.querySelector("#sendBtn").click(); });
  await p.waitForTimeout(1800);
  ok(await p.evaluate(() => /Brand new one/.test(document.body.textContent)), "the new card reached the page");
  await addRole(p, "NewCardCo");
  c = await card(p); ok(c && /Stored one/.test(c.text), "unkept new card doesn't replace or drop the stored one: " + JSON.stringify(c));
  await p.close();

  ok(errs.length === 0, "no page errors: " + errs.join(" | "));
  await b.close(); console.log(fails + " failed");
})();
