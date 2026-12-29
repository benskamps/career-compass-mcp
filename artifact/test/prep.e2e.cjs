// The prep sheet kept with a job: node artifact/test/prep.e2e.cjs "$PWD/artifact/dist/index.html" [folder for screenshots]
const { chromium } = require("playwright"); const path = require("path");
const file = process.argv[2], shots = process.argv[3];
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const J = (n) => ({ id: "b2", company: "Brightline", role: "Operations Lead", status: "interviewing", dateApplied: day(-9), dateDiscovered: day(-12), dateUpdated: day(-1) + "T12:00:00", postingText: "Runs 12 clinics.", interviewRounds: [{ type: "phone_screen", date: day(n), interviewers: [] }], notes: [], contacts: [] });
const CAREER = { profile: { name: "Sam Doe", summary: "" }, experience: [{ company: "MedFlow", role: "Director", startDate: "2020", endDate: "present", achievements: [{ metric: "Ran 14 systems", context: "", impact: "" }] }] };
const SHEET = (lead) => ({ lead, questions: [{ question: "Why us? <img src=x onerror=window.__pwn=1>", answer: "You ran 14 systems at MedFlow." }, { question: "Biggest win?", answer: "You saved 900 hours at MedFlow." }], gaps: [{ gap: "Payer contracts", say: "I haven't done those yet." }], ask: ["What does the first month look like?"] });
async function open(b, ctx, v, hash = "") {
  const c = await b.newContext({ reducedMotion: "reduce", ...ctx }), p = await c.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/ERR_|Failed to load/.test(m.text()) && p.errs.push(m.text()));
  await p.addInitScript((s) => { window.__seedDocs = s; }, { "data/users/u1/cc-data": { v, rev: 4, by: "old" } });
  await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") });
  await p.addInitScript((s) => { window.__json = (q) => { if (/prep sheet/.test(q)) { if (window.__fail) { window.__fail = 0; throw { code: "rate_limited" }; } window.__n = (window.__n || 0) + 1; return { ...s, lead: "Lead " + window.__n }; } return {}; }; }, SHEET(""));
  await p.goto("file://" + file + hash); await p.waitForFunction(() => window.__docs && document.querySelector(".view.on h1")); await p.waitForTimeout(900); return p;
}
const V = (n, x = {}) => ({ career: CAREER, pipeline: { lastUpdated: day(-1), applications: [J(n)] }, journal: [], work: {}, ...x });
const saved = async (p) => { await p.waitForTimeout(1100); return p.evaluate(() => window.__docs.get("data/users/u1/cc-data")?.v); };
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const nav = (p, to) => p.locator(`.topnav [data-go="${to}"]:visible, .bottombar [data-go="${to}"]:visible`).first().click();
const S = "#jobStep .prepsheet";
async function sheet(b, name, ctx) {
  const p = await open(b, ctx, V(1)), t = (m) => `${name}: ${m}`;
  await p.locator("#plan .lead").getByText("Prep sheet").click(); await p.waitForSelector(S); const v = await saved(p);
  ok(v.work.b2.prep.sheet.qs.length === 2 && v.work.b2.prep.at === day(0), t("written from Today and saved with the job")); ok(/Made .* for the phone screen/.test(await p.innerText(S)) && await p.locator(S + "[open]").count() === 1, t("dated, and open"));
  ok(/<img src=x/.test(await p.innerText(S)) && !(await p.evaluate(() => window.__pwn)), t("markup stays text")); ok(/Check “900”/.test(await p.innerText(S)) && !/Check “14”/.test(await p.innerText(S)), t("a number not in the history is pointed out"));
  ok(await p.locator('#jobStep .alsohere [data-q="prep"]').count() === 0 && await wide(p) <= 0, t("dropped from the list below, and fits")); if (shots) await p.screenshot({ path: path.join(shots, name + ".png"), fullPage: true });
  const print = p.locator(S).getByRole("link", { name: "Print it" }), href = await print.getAttribute("href"), sent = decodeURIComponent(href.split("#pack=")[1].replace(/&end$/, ""));
  ok(href.startsWith("https://www.brokenbranch.dev/labs/printshop/shop/#pack=") && await print.getAttribute("rel") === "noopener noreferrer" && await print.getAttribute("target") === "_blank", t("Print it opens Print Shop in a new tab, with the words after the #"));
  ok(/Operations Lead, Brightline/.test(sent) && sent.includes(new Date(day(1) + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })) && /14 systems/.test(sent) && /Check “900” before/.test(sent) && /- \[ \] What does the first month/.test(sent) && !/[^\\]<img/.test(sent), t("both sheets go: the job, the day, the answers, the warning and their questions"));
  await p.locator(S).getByRole("button", { name: "Save it as a file" }).click(); await p.waitForTimeout(150); ok(await p.evaluate(() => window.__dl) === "Prep sheet Brightline.md" && await p.evaluate(() => window.__dlText) === sent, t("the file holds the same words"));
  const tops = await p.locator(S + " .acts").last().evaluate((x) => [...x.children].map((c) => { const r = document.createRange(); r.selectNodeContents(c); return r.getBoundingClientRect().top; })); ok(Math.abs(tops[0] - tops[1]) < 1.5, t("the two stand on one line"));
  ok(await p.evaluate(() => [...document.querySelectorAll("#jobStep .prepsheet .acts")].every((x) => x.scrollWidth <= x.clientWidth)) && /anyone you give that link to can read them/.test(await p.innerText(S)), t("the row fits, and says where the words go"));
  await nav(p, "today"); ok(await p.locator("#plan .lead").getByText("Open my prep sheet").isVisible(), t("Today opens it instead")); await p.locator("#plan .lead").getByText("Open my prep sheet").click(); await p.waitForTimeout(200); ok(await p.evaluate(() => window.__n) === 1 && await p.isVisible(S + " ol"), t("without writing it again"));
  await p.evaluate(() => { window.__fail = 1; }); await p.click('[data-j="prepnew"]'); await p.waitForSelector(S + " .tnotice.bad"); ok(/Lead 1/.test(await p.innerText(S)), t("a failed new one keeps the old")); await p.locator(S).getByRole("button", { name: "Try again" }).click(); await p.waitForTimeout(400);
  ok(/Lead 2/.test(await p.innerText(S)), t("Try again replaces it"));
  await p.click('[data-j="prepdrop"]'); ok(!(await saved(p)).work.b2.prep && await p.locator(S).count() === 0 && await p.locator('#jobStep [data-q="prep"]').count() === 1, t("Remove takes it away")); await p.click("#undoBtn"); ok((await saved(p)).work.b2.prep && await p.isVisible(S), t("Undo brings it back"));
  await nav(p, "you"); ok(/prep sheets/.test(await p.innerText(".view.on")), t("listed with the saved data")); ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
async function rest(b) {
  const qs = [{ q: "Why?", a: "Because." }], old = { b2: { prep: { at: day(-3), round: "", sheet: { lead: "", qs, gaps: [], ask: [] } } } };
  let p = await open(b, {}, V(6, { work: old }), "#job/b2/interview"); ok(await p.locator(S).count() === 1 && await p.locator(S + "[open]").count() === 0 && !/round/.test(await p.innerText(S)), "a week ahead it's folded");
  await p.click(S + " summary"); await p.waitForTimeout(100); await p.evaluate(() => document.querySelector('[data-step="fit"]').click()); await p.click('[data-step="interview"]'); ok(await p.locator(S + "[open]").count() === 1, "opened by hand, it stays open"); await p.context().close();
  p = await open(b, {}, V(1, { work: { b2: { prep: { at: 5, sheet: { qs: "x" } } } } }), "#job/b2/interview"); ok(!p.errs.length && await p.isVisible('#jobStep [data-q="practice"]'), "bad saved data doesn't break the step"); await p.context().close();
  p = await open(b, {}, V(1, { career: {} }), "#job/b2/interview"); await p.click('#jobStep [data-q="prep"]'); ok(await p.isVisible("#jResume") && !(await p.evaluate(() => window.__n)), "no history: asks for the résumé first"); await p.fill("#jResume", "Sam Doe, MedFlow, zebra marker"); await p.click('[data-j="prep"]'); await p.waitForSelector(S); ok(!JSON.stringify(await saved(p)).includes("zebra marker"), "and doesn't save it");
  await p.click("#jobRec summary"); await p.click("#dRemove"); if (await p.isVisible("#mYes")) await p.click("#mYes"); ok(!(await saved(p)).work.b2, "removing the job removes the sheet"); await p.context().close();
}
(async () => {
  const b = await chromium.launch(); const run = (n, f) => f().catch((e) => ok(false, `${n} crashed: ${String(e.message).split("\n").slice(0, 4).join(" ")}`));
  await Promise.all([run("sheet", () => sheet(b, "prep", { viewport: { width: 1280, height: 900 } })), run("phone sheet", () => sheet(b, "pprep", { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, colorScheme: "dark" })), run("rest", () => rest(b))]);
  await b.close();
})();
