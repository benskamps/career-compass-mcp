// A job's page (Fit, Apply, Interview, Offer) and the finished résumé, with a mocked claude.ai.
//   node artifact/test/job.e2e.cjs "$PWD/artifact/dist/index.html" [folder for screenshots]
const { chromium } = require("playwright"); const path = require("path");
const file = process.argv[2], shots = process.argv[3];
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const RESUME = "Alex Rivera (fictional). Director of Operations, MedFlow, 2020 to present. Cut onboarding from 47 days to 11. Ran programs across 14 hospital systems. Operations Manager, Brightline Logistics, 2016 to 2020. Led a team of 42.";
const POSTING = "Northwind Care is hiring a Director of Operations. Must have: multi-site healthcare operations, team leadership. ".repeat(3);
const EVIL = `<img src=x onerror="window.__pwn=1"><script>window.__pwn=1</script>`;
const answers = ({ verdict, evil }) => {
  const x = evil || "";
  window.__json = (p) => {
    if (window.__failNext) { const c = window.__failNext; window.__failNext = null; throw { code: c }; }
    if (/fit check\. Compare/.test(p)) return { role: "Director of Operations", company: "Northwind Care", verdict, why: "Good record." + x, knockouts: [{ req: "Texas" + x, status: "clears", note: "Austin" }], musts: [{ req: "Multi-site operations" + x, status: "meets", proof: "“14 hospital systems”" + x }, { req: "Team leadership", status: verdict === "strong" ? "meets" : "missing", proof: verdict === "strong" ? "“team of 42”" : "" }], gaps: verdict === "strong" ? [] : [{ gap: "Payer contracts" + x, fix: "Say so." + x }], next: "Apply." };
    if (/writing the person's résumé/.test(p)) return { name: "Alex Rivera" + x, contact: "Austin" + x, summary: "Operations leader." + x, jobs: [
      { role: "Director of Operations", company: "MedFlow", dates: "2020 to present", bullets: [{ text: "Ran programs across 14 hospital systems." + x, answers: [1], from: "Ran programs across 14 hospital systems." }, { text: "Cut onboarding from 47 days to 11.", answers: [], from: "I personally cut onboarding from 47 days to 3" }, { text: "Saved $3M a year.", answers: [1] }, { text: "Led the payer team.", answers: [9] }] },
      { role: "Operations Manager", company: "Brightline Logistics", dates: "2016 to 2020", bullets: [{ text: "Led a team of 42.", answers: [2] }] },
      { role: "Chief Dreamer", company: "Madeup Corp", dates: "2019", bullets: [{ text: "Did things.", answers: [1] }] }],
      more: [{ heading: "Skills" + x, lines: ["Vendor management" + x] }], left: "Older warehouse work, because the posting is about hospitals." + x, check: { line: "Cut onboarding from 47 days to 11.", question: "Did you lead that yourself?" + x } };
    return {};
  };
};
async function open(b, ctx, { verdict = "strong", evil, seed } = {}) {
  const c = await b.newContext({ reducedMotion: "reduce", ...ctx }); const p = await c.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/ERR_|Failed to load/.test(m.text()) && p.errs.push(m.text()));
  if (seed) await p.addInitScript((s) => { window.__seedDocs = s; }, seed);
  await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") }); await p.addInitScript(answers, { verdict, evil });
  await p.goto("file://" + file); await p.waitForFunction(() => document.querySelector(".view.on h1")); await p.waitForTimeout(900);
  return p;
}
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = (p, n) => shots && p.screenshot({ path: path.join(shots, n + ".png"), fullPage: true });
const place = (p, to) => p.locator(`.topnav [data-go="${to}"]:visible, .bottombar [data-go="${to}"]:visible`).first().click();
const first = async (p) => { await p.click(".doors a >> nth=0"); await p.fill("#resumeText", RESUME); await p.fill("#postingText", POSTING); await p.click("#checkFit"); };
const saved = (p) => p.evaluate(() => window.__docs.get("data/users/u1/cc-data")?.v);
const prompts = (p, re) => p.evaluate((r) => window.__prompts.filter((x) => new RegExp(r).test(x)).length, re);
const APP = (x) => ({ id: "a1", company: "Lumen", role: "PM", status: "discovered", dateUpdated: "2026-12-20T00:00:00Z", interviewRounds: [], notes: [], contacts: [], ...x });
const DATA = (app, work) => ({ "data/users/u1/cc-data": { v: { career: { profile: { name: "Sam Doe", email: "sam@example.com", phone: "555 010 9999", location: "Austin", summary: "Analyst" }, experience: [{ company: "MedFlow", role: "Director of Operations", startDate: "2020", endDate: "present", achievements: [{ metric: "Ran programs across 14 hospital systems", context: "47 days to 11", impact: "i" }] }] }, pipeline: { lastUpdated: "2026-12-20T00:00:00Z", applications: [app] }, journal: [], ...(work ? { work } : {}) }, rev: 3, by: "old" } });

async function strong(b, name, ctx) {
  const p = await open(b, ctx), t = (m) => `${name}: ${m}`;
  await first(p); await p.waitForSelector('[data-j="see"]'); const wrote = await prompts(p, "writing the person"); await p.click('[data-j="see"]'); await p.waitForSelector("#jobStep .paper");
  ok(/This one's yours/.test(await p.innerText("#jobStep")) && wrote === 1, t("a strong fit with every must-have met brings its résumé unasked")); ok(await wide(p) <= 0, t("arrival fits")); await shot(p, name + "-arrive");
  const hl = await p.$$eval("#jobStep .hl", (x) => x.map((e) => e.textContent)), held = await p.$$eval("#jobStep .paper .gapt", (x) => x.map((e) => e.textContent).join("|"));
  ok(hl.join("|") === "Ran programs across 14 hospital systems.|Led a team of 42.", t("only lines that answer a proven must-have are marked: " + hl.join("|")));
  ok(/Saved \$3M/.test(held) && /Madeup Corp/.test(held), t("a number and an employer the history lacks are held"));
  await p.click('[data-draft="keep"]'); await p.waitForTimeout(200);
  ok(/Madeup Corp/.test(await p.innerText("#jobStep .checkone")), t("asks about the unknown employer first")); await p.click('[data-cv="cut"]');
  ok(/\$3M/.test(await p.innerText("#jobStep .checkone")) && !/Madeup/.test(await p.innerText("#jobStep")), t("cutting it removes the job, then asks about the number")); await p.click('[data-cv="cut"]');
  ok(/lead that yourself/.test(await p.innerText("#jobStep .checkone")), t("then Claude's own question")); await p.click('[data-cv="keep"]');
  ok(await p.locator("#jobStep .checkone").count() === 0 && /47 days/.test(await p.innerText("#jobStep .paper")), t("kept, and nothing left to check"));
  // Every line opens to its source; only words really in the history are shown as one.
  const panel = () => p.innerText("#jobStep .beside"), pickLine = (x) => p.click(`#jobStep .ln:has-text("${x}")`);
  ok(/Left out: Older warehouse work/.test(await panel()), t("says what was left out"));
  await pickLine("14 hospital systems"); ok(await p.innerText("#jobStep .source blockquote") === "Ran programs across 14 hospital systems." && await p.evaluate(() => document.activeElement.id) === "cvSource", t("a line opens to the words it came from")); ok(await wide(p) <= 0, t("source panel fits")); await shot(p, name + "-source");
  await pickLine("47 days"); ok(await p.locator("#jobStep .source blockquote").count() === 0 && /didn't point to one place/.test(await panel()), t("a source that isn't in the history is never shown"));
  await p.fill("#cvEdit", "Cut onboarding from 47 days to 11 with a new checklist."); await p.click('[data-cv="reword"]'); ok(/new checklist/.test(await p.innerText("#jobStep .paper")), t("a line can be reworded"));
  await pickLine("new checklist"); ok(/You wrote this wording/.test(await panel()), t("and says who wrote it"));
  await p.click('[data-cv="remove"]'); ok(!/new checklist/.test(await p.innerText("#jobStep .paper")), t("a line can be removed")); await p.click("#undoBtn"); ok(/new checklist/.test(await p.innerText("#jobStep .paper")), t("and Undo brings it back"));
  await p.waitForTimeout(1000); const v = await saved(p), id = v.pipeline.applications[0].id;
  ok(v.work?.[id]?.cv?.jobs.length === 2 && v.work[id].fit && !JSON.stringify(v.work).includes("fictional"), t("the check and the edited résumé are kept with the job, the pasted résumé isn't"));
  await place(p, "jobs"); await p.click("#cols [data-app]"); ok(await p.isVisible("#jobStep .paper") && await p.getAttribute('[data-step="apply"]', "aria-current") === "step" && await p.isHidden("#cols"), t("the job's page opens on the résumé")); ok(await wide(p) <= 0, t("job page fits")); await shot(p, name + "-job-resume");
  await p.click(".record summary"); await p.fill("#dNote", "half a note"); await p.selectOption("#dStatus", "interviewing"); await p.waitForTimeout(300);
  ok(await p.inputValue("#dNote") === "half a note", t("changing the stage keeps a half-typed note")); await p.waitForTimeout(900); ok((await saved(p)).pipeline.applications[0].status === "interviewing", t("the stage saves as it's picked"));
  for (const s of ["fit", "interview", "offer"]) { await p.click(`[data-step="${s}"]`); ok(await p.getAttribute(`[data-step="${s}"]`, "aria-current") === "step" && await wide(p) <= 0, t(s + " step opens and fits")); await shot(p, name + "-job-" + s); }
  ok((await saved(p)).pipeline.applications[0].status === "interviewing", t("opening a step never changes the stage"));
  await p.click("#closeDr"); ok(await p.isVisible("#cols [data-app]"), t("back to Jobs"));
  await p.click("#cols [data-app]"); if (!(await p.isVisible("#dRemove"))) await p.click(".record summary"); await p.click("#dRemove"); await p.waitForTimeout(1000); ok(!Object.keys((await saved(p)).work).length && /No jobs yet/.test(await p.innerText("#cols")), t("removing a job removes what it kept"));
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
async function stretch(b) {
  const p = await open(b, {}, { verdict: "stretch" });
  await first(p); await p.waitForSelector("#jobStep .vword"); await p.waitForTimeout(300);
  ok(await prompts(p, "writing the person") === 0, "stretch: no résumé is written unasked"); await p.click('[data-j="write"]'); await p.waitForSelector("#jobStep .paper");
  ok(!/This one's yours/.test(await p.innerText("#jobStep")) && await p.locator("#jobStep .hl").count() === 1, "stretch: asked for, it comes plainly, marking only proven must-haves"); await shot(p, "stretch-resume"); await p.context().close();
}
async function olderJob(b) {
  // Saved by the version that's live now: no work, no posting.
  const p = await open(b, {}, { seed: DATA(APP({ postingUrl: "https://jobs.example/1" })) }); await place(p, "jobs"); await p.click("#cols [data-app]");
  ok(await p.isVisible("#jPosting") && !(await p.isVisible("#jResume")), "older job: asks only for the posting it lacks"); await p.click('[data-j="fit"]'); ok(/Paste the job posting/.test(await p.innerText("#jobStep")), "older job: says what's missing");
  await p.fill("#jPosting", POSTING); await p.click('[data-step="offer"]'); await p.click('[data-step="fit"]'); ok((await p.inputValue("#jPosting")).length > 100, "older job: typed text survives a look at another step");
  await p.evaluate(() => { window.__failNext = "rate_limited"; }); await p.click('[data-j="fit"]'); await p.waitForSelector("#jobStep .tnotice"); ok(/too many requests/.test(await p.innerText("#jobStep")), "older job: a failure says why, in place");
  await p.click('[data-j="fit"]'); await p.click('[data-j="see"]'); await p.waitForSelector("#jobStep .paper"); const all = await p.evaluate(() => window.__prompts.join("\n"));
  ok(!/sam@example|555 010/.test(all) && /sam@example\.com/.test(await p.innerText("#jobStep .paper")), "older job: contact details stay out of the prompt and are added on the page");
  ok(await p.getAttribute("#jobStep .beside a", "href") === "https://jobs.example/1", "older job: links to the posting"); await p.waitForTimeout(1000); ok((await saved(p)).work.a1.posting.length > 100, "older job: the posting is kept with the job");
  // Stop leaves the earlier result alone.
  await p.evaluate(() => { window.__jsonDelay = 600; }); await p.click('[data-cv="again"]'); await p.click('[data-j="stop"]'); await p.waitForSelector("#jobStep .paper"); ok(await p.locator("#jobStep .tnotice").count() === 0, "older job: Stop keeps the résumé that was there");
  // Delete everything while one is being written.
  await p.click('[data-cv="again"]'); await place(p, "you"); ok(/With your jobs/.test(await p.innerText("#privacyPanel")), "older job: the privacy panel lists it"); await p.click("#pvWipe"); await p.click("#mYes"); await p.waitForTimeout(1800);
  ok(await p.evaluate(() => window.__docs.size) === 0, "older job: a late résumé writes nothing after Delete everything"); ok(!p.errs.length, "older job: no errors " + p.errs.join(" | ")); await p.context().close();
}
async function hostile(b) {
  const p = await open(b, {}, { evil: EVIL, seed: DATA(APP({ postingText: POSTING, postingUrl: "javascript:window.__pwn=1", role: "PM" + EVIL })) }); await place(p, "jobs"); await p.click("#cols [data-app]"); await p.click('[data-j="fit"]'); await p.click('[data-j="see"]'); await p.waitForSelector("#jobStep .paper");
  const bad = () => p.evaluate(() => window.__pwn || [...document.querySelectorAll("#drawer *")].filter((e) => /^(IMG|SCRIPT|IFRAME)$/.test(e.tagName) || [...e.attributes].some((x) => /^on/.test(x.name) || /javascript:/i.test(x.value))).length);
  ok(!(await bad()), "hostile: the résumé is inert"); await p.click('[data-step="fit"]'); ok(!(await bad()), "hostile: the fit step is inert"); await p.context().close();
  // Kept work that isn't in the page's shape is ignored, not drawn.
  const q = await open(b, {}, { seed: DATA(APP(), { a1: { fit: { verdict: 5 }, cv: { jobs: [{ lines: "x" }] } }, zz: 4 }) }); await place(q, "jobs"); await q.click("#cols [data-app]"); ok(await q.isVisible("#jobStep .vword") && !q.errs.length, "damaged: the job's page still opens " + q.errs.join(" | ")); await q.context().close();
}
(async () => {
  const b = await chromium.launch(); const run = (n, f) => f().catch((e) => ok(false, `${n} crashed: ${String(e.message).split("\n").slice(0, 4).join(" ")}`));
  await Promise.all([run("desktop", () => strong(b, "jdesk", { viewport: { width: 1280, height: 900 } })), run("phone", () => strong(b, "jphone", { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, colorScheme: "dark" })),
    run("stretch", () => stretch(b)), run("older", () => olderJob(b)), run("hostile", () => hostile(b))]);
  await b.close();
})();
