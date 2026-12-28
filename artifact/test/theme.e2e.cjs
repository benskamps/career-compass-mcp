// One page, three themes: switching, remembering the pick, and what stays the same.
//   node artifact/test/theme.e2e.cjs "$PWD/artifact/dist/index.html" [folder for screenshots]
const { chromium } = require("playwright"); const path = require("path");
const file = process.argv[2], shots = process.argv[3];
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const J = (id, company, status) => ({ id, company, role: "Director", status, dateApplied: "2026-01-02", dateDiscovered: "2026-01-02", dateUpdated: "2026-01-02T12:00:00", interviewRounds: [], notes: [], contacts: [] });
const fit = (n) => ({ fit: { role: "x", company: "y", verdict: "stretch", why: "Good.", knockouts: [], musts: [0, 1, 2].map((i) => ({ req: "Need " + i, status: i < n ? "missing" : "meets", proof: "" })), gaps: [], next: "" } });
const V = (x = {}) => ({ career: { profile: { name: "Sam Doe" } }, pipeline: { lastUpdated: "2026-01-02", applications: [J("a1", "Alder", "applied"), J("b2", "Bright", "discovered")] }, journal: [], work: { a1: fit(1), b2: fit(0) }, ...x });
const KEY = "data/users/u1/cc-data";
async function open(b, { ctx = {}, v, c } = {}) {
  c ||= await b.newContext({ reducedMotion: "reduce", ...ctx }); const p = await c.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/ERR_|Failed to load/.test(m.text()) && p.errs.push(m.text()));
  if (v) await p.addInitScript(([k, s]) => { window.__seedDocs = { [k]: { v: s, rev: 4, by: "old" } }; }, [KEY, v]);
  await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") });
  await p.goto("file://" + file); await p.waitForFunction(() => window.__docs && document.querySelector(".view.on h1")); await p.waitForTimeout(900); return p;
}
const now = (p) => p.evaluate(() => document.documentElement.dataset.look);
const saved = async (p) => { await p.waitForTimeout(1100); return p.evaluate((k) => window.__docs.get(k)?.v, KEY); };
const pick = async (p, k) => { if (!await p.isVisible("#themes")) await p.click("#themeName"); await p.locator(`#themes label:has([value=${k}])`).click(); };
const today = (p) => p.locator('.topnav [data-go="today"]:visible, .bottombar [data-go="today"]:visible').first().click();
const PIC = { charted: "#plan .chart", marked: "#plan .posting", briefing: "#plan .signfig svg" };
async function run(b, name, ctx) {
  const t = (m) => `${name}: ${m}`, p = await open(b, { ctx, v: V() }); let v;
  ok(await now(p) === "charted" && await p.isVisible(PIC.charted), t("starts in Charted")); const text = [], font = [];
  for (const k of ["marked", "briefing", "charted"]) {
    await pick(p, k); ok(await now(p) === k && await p.isChecked(`[value=${k}]`), t(`${k}: picked under You`)); if (shots) await p.screenshot({ path: path.join(shots, `${name}-you-${k}.png`), fullPage: true });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t(`${k}: You fits`));
    await today(p); ok(await p.isVisible(PIC[k]) && (await Promise.all(Object.values(PIC).map((s) => p.locator(s).count()))).filter(Boolean).length === 1, t(`${k}: Today has its picture and no other`));
    ok(await p.locator("header [data-only]:visible svg").count() === 1, t(`${k}: one mark`)); ok(await p.innerText("#themeName") !== "" && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t(`${k}: Today fits`));
    text.push(await p.innerText("#plan .lead")); font.push(await p.evaluate(() => getComputedStyle(document.querySelector("#plan h1")).fontFamily + getComputedStyle(document.body).backgroundColor));
    v = await saved(p); ok(v.look === k && v.pipeline.applications.length === 2 && v.work.a1.fit, t(`${k}: kept, with the jobs untouched`));
  }
  ok(new Set(text).size === 1, t("the headline is the same in every theme")); ok(new Set(font).size === 3, t("each theme's styles apply, and the last one's leave"));
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
async function rest(b) {
  let p = await open(b), c = p.context(); ok(await p.locator("#hello h1").count() === 1 && /which jobs you can reach/.test(await p.innerText("#hello h1")), "first visit: one headline");
  await pick(p, "briefing"); await today(p); ok(/straight answer/.test(await p.innerText("#hello h1")) && await p.locator("#hello .signfig").count() === 1, "first visit follows the theme"); ok((await saved(p)).look === "briefing", "a pick is kept before there are jobs");
  await p.close(); p = await open(b, { c }); ok(await now(p) === "briefing", "this browser remembers it before the account answers");
  await p.evaluate(() => localStorage.setItem("cc-look", "nonsense")); await p.close(); p = await open(b, { c }); ok(await now(p) === "charted" && !p.errs.length, "an unknown theme falls back"); await c.close();
  p = await open(b, { v: V({ look: "marked" }) }); ok(await now(p) === "marked" && await p.isVisible(PIC.marked) && await p.isChecked("#themes [value=marked]"), "a new device takes the account's theme");
  ok(/Theme\s+your pick/.test(await p.evaluate(() => document.querySelector("#privacyPanel").textContent.replace(/(Theme)/, "$1 "))), "listed with what is kept"); await p.context().close();
  p = await open(b, { v: V({ look: "<b>x" }) }); ok(await now(p) === "charted" && !p.errs.length, "bad saved data doesn't break it"); await p.context().close();
  p = await open(b, { v: V({ privacy: { privateMode: true } }) }); await pick(p, "marked"); const v = await saved(p); ok(await now(p) === "marked" && !v.look && !await p.evaluate(() => localStorage.getItem("cc-look")), "private mode: changes the page and keeps nothing"); await p.context().close();
}
(async () => { const b = await chromium.launch(); await Promise.all([run(b, "desktop", { viewport: { width: 1280, height: 900 } }), run(b, "phone-dark", { viewport: { width: 360, height: 780 }, colorScheme: "dark", hasTouch: true, isMobile: true }), rest(b)]); await b.close(); })();
