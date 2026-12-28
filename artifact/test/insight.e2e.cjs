// What Claude notices on Today, and remembering a résumé when a job is kept.
//   node artifact/test/insight.e2e.cjs "$PWD/artifact/dist/index.html" [folder for screenshots]
const { chromium } = require("playwright"); const path = require("path");
const file = process.argv[2], shots = process.argv[3];
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const J = (id, company, status, x = {}) => ({ id, company, role: "Director", status, dateDiscovered: "2026-01-02", dateUpdated: "2026-01-02T12:00:00", interviewRounds: [], notes: [], contacts: [], ...x });
const FIT = { role: "Head of Ops", company: "Fernway", verdict: "stretch", why: "Good record.", knockouts: [], musts: [{ req: "Payer contracts", status: "missing", proof: "" }], gaps: [{ gap: "Payer contracts", fix: "Say so." }], next: "Apply." };
const JOBS = [J("a1", "Alder", "rejected"), J("b2", "Bright", "rejected"), J("c3", "Cove", "discovered"), J("d4", "Dune", "applied", { dateApplied: "2026-01-02" })];
const CAREER = { profile: { name: "Sam Doe", summary: "" }, experience: [{ company: "MedFlow", role: "Director", startDate: "2020", endDate: "present", achievements: [] }] };
const V = (x = {}) => ({ career: CAREER, pipeline: { lastUpdated: "2026-01-02", applications: JOBS }, journal: [], work: { a1: { fit: FIT } }, ...x });
const NOTES = { notices: [{ title: "Payer contracts keep coming up <img src=x onerror=window.__pwn=1>", why: "Both rejections list it as missing.", next: "Write the closest story you have.", jobs: ["j1", "j2"] }, { title: "Only one job", why: "x", next: "", jobs: ["j1"] }] };
const CV = "Sam Doe\nsam@example.com\nDirector, MedFlow, 2020 - Present\n- Ran 14 systems across nine clinics\n- Cut intake time 40%\nSkills: SQL, Budgeting";
const HIST = { name: "Sam Doe", email: "sam@example.com", jobs: [{ role: "Director", company: "MedFlow", start: "2020", end: "present", bullets: ["Ran 14 systems across nine clinics", "Cut intake time 60%"] }, { role: "CEO", company: "Invented Inc", start: "", end: "", bullets: [] }], skills: ["SQL"], education: [] };
async function open(b, ctx, v) {
  const c = await b.newContext({ reducedMotion: "reduce", ...ctx }); const p = await c.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/ERR_|Failed to load/.test(m.text()) && p.errs.push(m.text()));
  if (v) await p.addInitScript((s) => { window.__seedDocs = s; }, { "data/users/u1/cc-data": { v, rev: 4, by: "old" } });
  await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") });
  await p.addInitScript(([notes, hist, fit]) => { window.__json = (q) => {
    if (/whole job search/.test(q)) { window.__looks = (window.__looks || 0) + 1; if (window.__failLook) { window.__failLook = 0; throw { code: "rate_limited" }; } return window.__notes || notes; }
    if (/Copy this résumé into fields/.test(q)) { if (window.__failHist) { window.__failHist = 0; throw { code: "invalid_json" }; } return hist; }
    if (/fit check\. Compare/.test(q)) return fit;
    return {}; }; }, [NOTES, HIST, FIT]);
  await p.goto("file://" + file); await p.waitForFunction(() => window.__docs && document.querySelector(".view.on h1")); await p.waitForTimeout(900); return p;
}
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = (p, n) => shots && p.screenshot({ path: path.join(shots, n + ".png"), fullPage: true });
const saved = async (p) => { await p.waitForTimeout(1100); return p.evaluate(() => window.__docs.get("data/users/u1/cc-data")?.v); };
const looks = (p) => p.evaluate(() => window.__looks || 0);
const nav = (p, to) => p.locator(`.topnav [data-go="${to}"]:visible, .bottombar [data-go="${to}"]:visible`).first().click();
const focusKept = (p) => p.evaluate(() => document.activeElement !== document.body);

async function notices(b, name, ctx) {
  const p = await open(b, ctx, V()), t = (m) => `${name}: ${m}`, box = p.locator(".noticed");
  await p.waitForSelector(".pattern"); ok(await looks(p) === 1 && await p.locator(".pattern").count() === 1, t("looks by itself once, and drops a pattern seen in one job"));
  ok(/<img src=x/.test(await p.innerText(".pattern h3")) && !(await p.evaluate(() => window.__pwn)), t("markup in a notice stays text"));
  ok(await p.locator(".seen a").count() === 2 && await wide(p) <= 0, t("names its jobs, and fits")); await shot(p, name);
  let v = await saved(p); ok(v.noticed.items.length === 1 && v.noticed.sig, t("saved"));
  await nav(p, "jobs"); await nav(p, "today"); await p.waitForTimeout(200); ok(await looks(p) === 1, t("not again the same day"));
  await p.locator(".seen a").first().click(); ok(/^#job\/(a1|b2)/.test(await p.evaluate(() => location.hash)), t("a job it names opens")); await nav(p, "today");
  await box.getByText("Not useful").click(); v = await saved(p); ok(!v.noticed.items.length && v.noticed.no.length === 1 && /Nothing stands out/.test(await box.innerText()) && await focusKept(p), t("Not useful removes it and is remembered"));
  await box.getByText("Look again").click(); await p.waitForTimeout(300); ok(await looks(p) === 2 && await p.locator(".pattern").count() === 0 && /weren't useful/.test(await p.evaluate(() => window.__prompts.at(-1))), t("and it doesn't come back"));
  await p.evaluate(() => { window.__notes = { notices: [{ title: "Another pattern", why: "Seen twice.", next: "", jobs: ["j1", "j2"] }] }; }); await box.getByText("Look again").click(); await p.waitForSelector(".pattern");
  await box.getByText("Work on it with Claude").click(); await p.waitForTimeout(400); ok(await p.isVisible("#ask") && /Another pattern/.test(JSON.stringify(await p.evaluate(() => window.__inputs.at(-1)))), t("opens Ask with it")); await p.click("#askClose"); await p.waitForTimeout(150);
  await p.evaluate(() => { window.__failLook = 1; }); await box.getByText("Look again").click(); await box.getByRole("button", { name: "Try again" }).waitFor(); ok(true, t("a failure says so")); await box.getByRole("button", { name: "Try again" }).click(); await p.waitForSelector(".pattern");
  await box.getByText("Only look when I ask").click(); v = await saved(p); ok(v.noticed.off === true && await box.getByText("Look on its own each day").isVisible(), t("can be told to wait until asked"));
  await nav(p, "you"); ok(/What Claude noticed/.test(await p.innerText(".view.on")), t("listed with the saved data"));
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
async function quiet(b) {
  let p = await open(b, {}, V({ pipeline: { applications: JOBS.slice(0, 2) } })); ok(await looks(p) === 0 && await p.locator(".noticed").count() === 0, "two jobs: nothing to compare"); await p.context().close();
  p = await open(b, {}, V({ career: {}, work: {} })); ok(await looks(p) === 0 && await p.getByText("Look across my jobs").isVisible(), "never used Claude here: a button, not a call"); await p.getByText("Look across my jobs").click(); await p.waitForSelector(".pattern"); ok(true, "the button looks"); await p.context().close();
  const at = "2026-01-01T09:00", items = [{ t: "Old one", w: "w", n: "", jobs: ["a1", "gone"] }, { t: "Good one", w: "w", n: "", jobs: ["a1", "b2"] }];
  p = await open(b, {}, V({ noticed: { at, sig: "x", off: true, no: [], items } })); ok(await looks(p) === 0 && await p.locator(".pattern").count() === 1, "turned off: no call, and a removed job takes its notice with it"); await p.context().close();
  p = await open(b, {}, V({ noticed: { at, sig: "x", off: false, no: [], items } })); await p.waitForTimeout(200); ok(await looks(p) === 1, "a new day with changes looks again");
  const sig = (await saved(p)).noticed.sig; await p.context().close(); p = await open(b, {}, V({ noticed: { at, sig, off: false, no: [], items } })); ok(await looks(p) === 0, "a new day with nothing changed doesn't"); await p.context().close();
  p = await open(b, {}, V({ noticed: "junk" })); ok(!p.errs.length && await p.locator(".pattern").count() === 1, "bad saved data doesn't break Today"); await nav(p, "you"); await p.getByText("Delete everything", { exact: true }).click(); await p.click("#mYes"); await p.waitForTimeout(1200); ok(!(await p.evaluate(() => JSON.stringify([...window.__docs.entries()]))).includes("noticed"), "Delete everything takes the notices too"); await p.context().close();
}
async function remember(b, name, ctx) {
  const p = await open(b, ctx), t = (m) => `${name}: ${m}`;
  const check = async () => { await p.click(".doors a >> nth=0"); await p.fill("#postingText", "Fernway needs a Head of Ops. ".repeat(8)); await p.fill("#resumeText", CV); await p.click("#checkFit"); await p.waitForSelector("#jobStep .vword"); };
  await check(); ok(await p.isVisible('[data-draft="both"]') && await p.isVisible('[data-draft="keep"]') && await wide(p) <= 0, t("offers both, or just the job")); await shot(p, name + "-offer");
  await p.click('[data-draft="both"]'); await p.waitForSelector('[data-memo="undo"]'); await shot(p, name + "-done");
  let v = await saved(p); ok(v.pipeline.applications.length === 1 && v.career.experience.length === 1 && v.career.experience[0].achievements.length === 1 && v.career.skills.length === 1, t("one press saves the job and the history")); ok(!/60%|Invented/.test(JSON.stringify(v.career)) && /2 things didn't match/.test(await p.innerText(".memo")), t("what isn't in the résumé is left out, and said")); ok(await wide(p) <= 0, t("fits"));
  await p.click('[data-memo="undo"]'); v = await saved(p); ok(!v.career?.experience?.length && v.pipeline.applications.length === 1 && await focusKept(p), t("Forget it keeps the job only"));
  await p.click('[data-step="fit"]'); await p.evaluate(() => { window.__failHist = 1; }); await p.click('[data-q="save"]'); await p.waitForSelector('[data-memo="again"]'); ok(!(await saved(p)).career?.experience?.length, t("a failure saves nothing")); await p.click('[data-memo="again"]'); await p.waitForSelector('[data-memo="undo"]');
  await p.getByText("Look it over").click(); ok(/MedFlow/.test(await p.innerText(".view.on")), t("You shows it")); await nav(p, "today");
  await p.reload(); await p.waitForTimeout(100); ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
  const q = await open(b, ctx); await q.click(".doors a >> nth=0"); await q.fill("#postingText", "Fernway needs a Head of Ops. ".repeat(8)); await q.fill("#resumeText", CV); await q.click("#checkFit"); await q.waitForSelector("#jobStep .vword"); await q.click('[data-draft="keep"]'); v = await saved(q); ok(v.pipeline.applications.length === 1 && !v.career?.experience?.length && !JSON.stringify(v).includes("nine clinics"), t("Just the job saves no résumé")); await q.context().close();
  const u = await open(b, ctx); await u.click(".doors a >> nth=0"); await u.fill("#postingText", "Fernway needs a Head of Ops. ".repeat(8)); await u.fill("#resumeText", CV); await u.click("#checkFit"); await u.waitForSelector("#jobStep .vword"); await u.click('[data-draft="both"]'); await u.waitForSelector('[data-memo="undo"]'); await u.click("#undoBtn"); v = await saved(u); ok(!v.pipeline.applications.length && !v.career?.experience?.length && await u.isVisible('[data-draft="both"]'), t("Undo takes back both")); await u.context().close();
}
(async () => {
  const b = await chromium.launch(); const run = (n, f) => f().catch((e) => ok(false, `${n} crashed: ${String(e.message).split("\n").slice(0, 4).join(" ")}`));
  const D = { viewport: { width: 1280, height: 900 } }, P = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, colorScheme: "dark" };
  await Promise.all([run("notices", () => notices(b, "notice", D)), run("phone notices", () => notices(b, "pnotice", P)), run("quiet", () => quiet(b)), run("remember", () => remember(b, "memo", D)), run("phone remember", () => remember(b, "pmemo", P))]);
  await b.close();
})();
