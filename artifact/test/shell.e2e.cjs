// The shell: Today, Jobs, You, addresses and Back, answered questions and Undo, drafts, and Ask beside the page.
//   node artifact/test/shell.e2e.cjs "$PWD/artifact/dist/index.html" [folder for screenshots]
const { chromium } = require("playwright"); const path = require("path");
const file = process.argv[2], shots = process.argv[3];
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const J = (id, company, role, status, x = {}) => ({ id, company, role, status, dateDiscovered: day(-30), dateUpdated: day(-30) + "T12:00:00", interviewRounds: [], notes: [], contacts: [], ...x });
const FIT = (verdict) => ({ role: "x", company: "y", verdict, why: "Good record.", knockouts: [], musts: [{ req: "Operations", status: "meets", proof: "“14 systems”" }, { req: "Budget", status: verdict === "strong" ? "meets" : "missing", proof: verdict === "strong" ? "“$8M”" : "" }], gaps: [{ gap: "Payer contracts", fix: "Say so." }], next: "Apply." });
const CV = { name: "Sam Doe", contact: "Austin", jobs: [{ role: "Director", company: "MedFlow", dates: "2020", lines: [{ t: "Ran 14 systems.", m: 1 }] }], more: [] };
const JOBS = [
  J("a1", "Alder Clinics", "Regional Director", "offer", { dateApplied: day(-30), offer: { baseSalary: 140000, currency: "USD", expiresDate: day(2) } }),
  J("b2", "Brightline", "Operations Lead", "interviewing", { dateApplied: day(-20), interviewRounds: [{ type: "phone_screen", date: day(-1), interviewers: [] }] }),
  J("c3", "Harbor Health", "VP Operations", "applied", { dateApplied: day(-16), postingText: "Harbor Health needs a VP Operations." }),
  J("d4", "Junewood", "Head of Programs", "applied", { dateApplied: day(-3) }),
  J("e5", "Northwind Care", "Director of Operations", "discovered", { postingText: "Northwind posting" }),
  J("f6", "Oldtown", "Manager", "rejected"),
];
const CAREER = { profile: { name: "Sam Doe", title: "Director" }, experience: [{ company: "MedFlow", role: "Director", startDate: "2020", endDate: "present", achievements: [{ metric: "Ran 14 systems", context: "c", impact: "i" }] }] };
const SEED = (jobs = JOBS, work = { e5: { fit: FIT("strong"), cv: CV } }) => ({ "data/users/u1/cc-data": { v: { career: CAREER, pipeline: { lastUpdated: day(-1), applications: jobs }, journal: [], work }, rev: 4, by: "old" } });
async function open(b, ctx, { seed, hash = "" } = {}) {
  const c = await b.newContext({ reducedMotion: "reduce", ...ctx }); const p = await c.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/ERR_|Failed to load/.test(m.text()) && p.errs.push(m.text()));
  if (seed) await p.addInitScript((s) => { window.__seedDocs = s; }, seed);
  await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") });
  await p.addInitScript(([strong]) => { window.__json = (q) => {
    if (window.__failNext) { const c = window.__failNext; window.__failNext = null; throw { code: c }; }
    if (/fit check\. Compare/.test(q)) return { ...strong, role: "Head of Ops", company: "Fernway" };
    if (/short follow-up email/.test(q)) return { text: "Hello,\n\nI applied two weeks ago. Is there anything more I can send you?\n\nSam Doe" };
    if (/writing the person's résumé/.test(q)) return { name: "Sam Doe", contact: "", summary: "", jobs: [{ role: "Director", company: "MedFlow", dates: "2020", bullets: [{ text: "Ran 14 systems.", answers: [1] }] }], more: [] };
    if (/Ask main question/.test(q)) return { question: "Why this role?", kind: "why" };
    return {}; }; }, [FIT("strong")]);
  await p.goto("file://" + file + hash); await p.waitForFunction(() => window.__docs && document.querySelector(".view.on h1")); await p.waitForTimeout(900);
  return p;
}
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = (p, n, full = true) => shots && p.screenshot({ path: path.join(shots, n + ".png"), fullPage: full });
const saved = async (p) => { await p.waitForTimeout(1100); return p.evaluate(() => window.__docs.get("data/users/u1/cc-data")?.v); };
const app = async (p, id) => (await saved(p)).pipeline.applications.find((a) => a.id === id);
const nav = (p, to) => p.locator(`.topnav [data-go="${to}"]:visible, .bottombar [data-go="${to}"]:visible`).first().click();
const hash = (p) => p.evaluate(() => location.hash);
const h1 = (p) => p.locator(".view.on h1:visible").first().innerText();

async function today(b, name, ctx) {
  const p = await open(b, ctx, { seed: SEED() }), t = (m) => `${name}: ${m}`;
  ok(/Alder Clinics needs an answer by/.test(await h1(p)), t("the most urgent step is the headline: " + await h1(p))); ok(await wide(p) <= 0, t("Today fits")); await shot(p, name + "-today");
  ok(await p.locator("#plan .loop").count() === 3 && /Three quick answers/.test(await p.innerText("#plan")), t("three questions to answer"));
  ok(/Junewood/.test(await p.innerText("#plan .easy")) && /comes back here/.test(await p.innerText("#plan .easy")), t("what needs nothing says when it comes back"));
  // Nothing yet: moves the date, writes the follow-up, and can be undone.
  const harbor = p.locator('#plan .loop[data-of="c3"]'); await harbor.getByText("Nothing yet").click(); await p.waitForSelector("#plan .draft .btn");
  ok(/Is there anything more/.test(await p.innerText("#plan .loop.closed")) && (await app(p, "c3")).followUpDue > day(5), t("nothing yet drafts a follow-up and moves the date")); await shot(p, name + "-today-draft");
  ok(await p.evaluate(() => !document.activeElement.closest("body > *[hidden]") && document.activeElement !== document.body), t("focus stays on the page after an answer"));
  await p.click("#undoBtn"); ok(!(await app(p, "c3")).followUpDue && await harbor.getByText("Nothing yet").isVisible(), t("Undo puts the date and the question back"));
  await harbor.getByText("They said no").click(); ok((await app(p, "c3")).status === "rejected", t("they said no closes it"));
  await p.locator('#plan .loop[data-of="e5"]').getByText("Yes, I sent it").click(); const e = await app(p, "e5"); ok(e.status === "applied" && e.dateApplied === day(0) && e.tailoredResumeVersion, t("a sent résumé is dated and remembered"));
  await p.locator('#plan .loop[data-of="b2"]').getByText("Tell Claude about it").click(); ok(await p.isVisible("#ask") && /Brightline/.test(await p.inputValue("#input")), t("the debrief opens Ask, ready to fill in"));
  ok(await p.locator('#plan .loop[data-of="b2"]:not(.closed)').count() === 1, t("opening Ask doesn't close the question")); await shot(p, name + "-ask", false);
  await p.click("#askClose"); await p.waitForTimeout(150); ok(await p.isHidden("#ask"), t("Ask closes"));
  await p.locator('#plan .loop[data-of="b2"]').getByText("I'm through").click(); ok((await app(p, "b2")).interviewRounds[0].outcome && await p.isVisible("#plan .allclear"), t("the last answer: all caught up")); await shot(p, name + "-today-done");
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
async function places(b, name, ctx) {
  const p = await open(b, ctx, { seed: SEED() }), t = (m) => `${name}: ${m}`;
  await nav(p, "jobs"); ok(await hash(p) === "#jobs" && await p.locator("#cols .row:visible").count() === 5, t("Jobs lists open jobs, closed ones folded")); ok(await wide(p) <= 0, t("Jobs fits")); await shot(p, name + "-jobs");
  ok(/^Offer[\s\S]*Talking[\s\S]*Applied[\s\S]*Deciding/.test((await p.$$eval("#cols section h2", (x) => x.map((e) => e.textContent).join(" ")))), t("groups run from the offer back"));
  await p.click('#cols [data-app="b2"]'); ok(/^#job-b2/.test(await hash(p)) && await h1(p) === "Operations Lead" && /Brightline/.test(await p.title()), t("a job has its own address and title")); ok(await wide(p) <= 0, t("job page fits")); await shot(p, name + "-job");
  ok(await p.evaluate(() => document.activeElement?.id) === "drTitle", t("focus moves to the job's heading"));
  for (const s of ["fit", "apply", "interview", "offer"]) { await p.click(`#jobSteps [data-step="${s}"]`); ok(await hash(p) === "#job-b2-" + s && await wide(p) <= 0, t(s + " has its own address and fits")); }
  await p.goBack(); await p.waitForTimeout(150); ok(await hash(p) === "#job-b2-interview" && await p.getAttribute('[data-step="interview"]', "aria-current") === "step", t("Back returns to the step before"));
  await p.click("#closeDr"); await p.waitForTimeout(100); ok(await hash(p) === "#jobs" && await p.isVisible("#cols"), t("back to Jobs"));
  await p.goBack(); await p.waitForTimeout(150); ok(await h1(p) === "Operations Lead", t("Back opens the job again"));
  // Practice lives in the job and survives a look elsewhere.
  await p.click('#jobStep [data-q="practice"]'); ok(await p.isVisible("#jobLive #ivForm") && await p.inputValue("#ivRole") === "Operations Lead", t("practice opens inside the job, filled in")); await p.click("#ivStart"); await p.waitForSelector("#ivAnswer"); await p.fill("#ivAnswer", "half typed"); await shot(p, name + "-practice"); ok(await wide(p) <= 0, t("practice fits"));
  await p.click('[data-step="fit"]'); await p.click('[data-step="interview"]'); ok(await p.inputValue("#ivAnswer") === "half typed", t("a look at another step keeps the answer"));
  // Ask knows the job, sits beside it, and Back closes it.
  const askBtn = p.locator("#askBtn:visible, #askTab:visible").first(); await askBtn.click(); ok(await p.isVisible("#ask") && /About Brightline/.test(await p.innerText("#composerTop")), t("Ask knows the job on screen"));
  if (name === "wide") ok(await p.isVisible("#ivAnswer") && await wide(p) <= 0, t("the page stays beside Ask")); else ok(await p.evaluate(() => document.querySelector("#main").inert), t("on a phone Ask covers the page"));
  await p.fill("#input", "What about the gap?"); await p.click("#sendBtn"); await p.waitForTimeout(600); const inp = await p.evaluate(() => JSON.stringify(window.__inputs.at(-1))); ok(/App note: they're looking at the Operations Lead job at Brightline, board ID b2/.test(inp), t("the question carries the job")); await shot(p, name + "-ask-job", false);
  await p.goBack(); await p.waitForTimeout(200); ok(await p.isHidden("#ask") && await h1(p) === "Operations Lead", t("Back closes Ask, not the job"));
  await nav(p, "you"); ok(await h1(p) === "You" && /Sam Doe/.test(await p.innerText("#v-you")) && await wide(p) <= 0, t("You holds the history")); await shot(p, name + "-you");
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
async function record(b) {
  const p = await open(b, {}, { seed: SEED(), hash: "#job/a1" }); ok(await h1(p) === "Regional Director", "record: a job's address opens it");
  await p.click(".record summary"); await p.fill("#dDecide", day(9)); await p.fill("#dNote", "They called."); await p.click("#dSave"); const a = await app(p, "a1"); ok(a.offer.expiresDate === day(9) && a.offer.baseSalary === 140000 && /They called/.test(a.notes.at(-1)), "record: the deadline and note save, the rest of the offer stays");
  await p.selectOption("#dStatus", "accepted"); ok((await app(p, "a1")).status === "accepted" && /You got the Alder Clinics job/.test(await p.innerText("#jobNow")), "record: the stage saves as it's picked"); await p.click("#undoBtn"); ok((await app(p, "a1")).status === "offer" && await p.inputValue("#dStatus") === "offer", "record: and can be undone");
  await p.click("#dRemove"); ok(!(await app(p, "a1")) && await hash(p) === "#jobs", "record: removing goes back to Jobs"); await p.click("#undoBtn"); ok((await app(p, "a1"))?.offer.baseSalary === 140000, "record: Undo brings it back whole");
  ok(!p.errs.length, "record: no errors " + p.errs.join(" | ")); await p.context().close();
  // Addresses: letters, digits and hyphens only; the older slashes still open; an id may hold hyphens or end like a step.
  const ODD = [...JOBS, J("x-1-y", "Oddly", "Hyphen Lead", "applied", { dateApplied: day(-3) }), J("best-offer", "Stepped", "Offer Lead", "applied", { dateApplied: day(-3) })];
  for (const [h, role, step] of [["#job-b2-fit", "Operations Lead", "fit"], ["#job/b2/offer", "Operations Lead", "offer"], ["#job-x-1-y-apply", "Hyphen Lead", "apply"], ["#job-x-1-y", "Hyphen Lead", ""], ["#job-best-offer", "Offer Lead", ""], ["#job-best-offer-fit", "Offer Lead", "fit"]]) {
    const q = await open(b, {}, { seed: SEED(ODD), hash: h }); ok(await h1(q) === role && (!step || await q.getAttribute(`[data-step="${step}"]`, "aria-current") === "step"), "address " + h);
    if (h === "#job-b2-fit") { ok(await q.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].every((a) => /^#[\w-]+$/.test(a.getAttribute("href")))), "every link in the page is a plain name"); ok(/All jobs/.test(await q.innerText("#closeDr")), "the way back names where it goes"); await q.click("#closeDr"); ok(await hash(q) === "#jobs", "and goes there"); }
    await q.context().close();
  }
  for (const ctx of [{ viewport: { width: 1280, height: 800 } }, { viewport: { width: 360, height: 780 } }]) {
    const w = ctx.viewport.width, q = await open(b, ctx, { seed: SEED() }), add = q.locator('.top .btn[data-go="new"]');
    await add.click(); ok(await add.getAttribute("aria-current") === "page", w + ": Add a job is marked while it's open"); await nav(q, "you"); ok(await add.getAttribute("aria-current") === null, w + ": and not after");
    for (const [i, id] of ["hist", "cardView", "themes", "dataBox"].entries()) { await q.locator("#youJump button").nth(i).click(); await q.waitForTimeout(80); const top = await q.evaluate((x) => document.getElementById(x).getBoundingClientRect().top, id); ok(top >= 40 && top < 780 && await q.evaluate((x) => document.activeElement.id === x, id) && await hash(q) === "#you", `${w}: You jumps to ${id}`); }
    ok(await wide(q) <= 0, w + ": fits"); await shot(q, "you-" + w, false); await add.click(); await shot(q, "new-" + w, false); await q.context().close();
  }
  for (const [h, want] of [["#home", "today"], ["#board", "jobs"], ["#history", "you"], ["#job/nope", "jobs"], ["#ask", "ask"]]) { const q = await open(b, {}, { seed: SEED(), hash: h }); ok(want === "ask" ? await q.isVisible("#ask") : await q.isVisible("#v-" + want), `old address ${h} opens ${want}`); await q.context().close(); }
}
async function first(b, name, ctx) {
  const p = await open(b, ctx), t = (m) => `${name}: ${m}`;
  ok(await p.locator(".doors a:visible").count() === 4 && await wide(p) <= 0, t("four ways in")); await shot(p, name + "-doors"); ok(await p.locator("button:visible, a:visible, textarea:visible").count() <= 14, t("few controls on the first screen: " + await p.locator("button:visible, a:visible, textarea:visible").count()));
  await p.click('.doors [data-start="offer"]'); ok(await p.isVisible("#ofForm") && await h1(p) === "Your offer" && /Not saved yet/.test(await p.innerText("#jobNow")), t("an offer opens the call, as a draft")); await shot(p, name + "-draft-offer"); ok(await wide(p) <= 0, t("draft fits"));
  await p.fill("#ofCompany", "Lumen, PM"); await p.fill("#ofBase", "120,000"); ok(!(await saved(p)), t("nothing is saved while it's a draft"));
  await p.click('[data-draft="keep"]'); ok(await p.evaluate(() => !!document.activeElement.closest("#jobNow")), t("focus moves to the next step")); const v = await saved(p), a = v.pipeline.applications[0]; ok(a.company === "Lumen" && a.role === "PM" && a.status === "offer" && a.offer.baseSalary === 120000 && await p.inputValue("#ofBase") === "120,000", t("keeping it saves the job and leaves the form as it was"));
  await p.click("#undoBtn"); await p.waitForTimeout(300); ok(!(await saved(p)).pipeline.applications.length && /Not saved yet/.test(await p.innerText("#jobNow")), t("Undo makes it a draft again")); await p.click('[data-draft="drop"]'); ok(await p.isVisible(".doors"), t("Discard returns to the start"));
  await p.click(".doors a >> nth=0"); ok(await p.isVisible("#resumeText"), t("the first job asks for the résumé")); await p.click("#checkFit"); ok(/posting first/.test(await p.innerText("#startHint")), t("says what's missing")); await shot(p, name + "-new");
  await p.fill("#postingText", "Fernway needs a Head of Ops. ".repeat(8)); await p.fill("#resumeText", "Sam Doe, Director, MedFlow, 2020. Ran 14 systems."); await p.click("#checkFit"); await p.waitForSelector("#jobStep .vword"); await p.waitForSelector('[data-j="see"]');
  ok(await h1(p) === "Head of Ops" && /Fernway/.test(await p.innerText("#jobHead")) && await hash(p) === "#job-draft-fit", t("the posting names the job")); await shot(p, name + "-verdict"); ok(await wide(p) <= 0, t("verdict fits"));
  await p.click('[data-j="see"]'); ok(await p.isVisible("#jobStep .paper"), t("the résumé is already there")); await p.click('[data-draft="keep"]'); const k = await saved(p); ok(k.pipeline.applications[0].postingText && k.work[k.pipeline.applications[0].id].cv && !JSON.stringify(k).includes("Ran 14 systems. Sam") && await p.isVisible("#jobStep .paper"), t("kept with its check and résumé"));
  await p.click('[data-step="fit"]'); ok(await p.isVisible('[data-q="save"]'), t("offers to save the history so it's asked once")); await nav(p, "today"); ok(/Your Fernway résumé is ready/.test(await p.innerText("#plan")), t("Today says it's ready to send"));
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
// A long search: 45 jobs, twenty of them quiet for a month.
const MANY = [...JOBS, ...Array.from({ length: 45 }, (_, i) => J("m" + i, "Company " + i, "Manager " + i, i < 20 ? "applied" : i < 32 ? "applied" : "discovered", i < 20 ? { dateApplied: day(-40 - i), dateDiscovered: day(-50), dateStatusChanged: day(-40 - i) + "T12:00:00Z" } : i < 32 ? { dateApplied: day(-9), dateStatusChanged: day(-9) + "T12:00:00Z" } : {}))];
async function many(b, name, ctx) {
  const p = await open(b, ctx, { seed: SEED(MANY) }), t = (m) => `${name}: ${m}`, left = async () => (await saved(p)).pipeline.applications.filter((a) => a.status === "ghosted").length;
  const badge = await p.locator("[data-count]:visible").first().innerText(); ok(+badge <= 4 && await p.locator("#plan .loop").count() <= 3, t("the badge counts what Today shows: " + badge)); await shot(p, name + "-today");
  await nav(p, "jobs"); const tall = await p.evaluate(() => document.documentElement.scrollHeight); ok(await p.locator("#cols section .row").count() <= 17 && await wide(p) <= 0, t(`long groups are cut (${tall}px)`)); await shot(p, name + "-jobs");
  await p.fill("#jobFind", "manager 31"); ok(await p.locator("#cols .row").count() === 1, t("find narrows the list")); await p.fill("#jobFind", "zzz"); ok(/No job matches/.test(await p.innerText("#cols")), t("and says when nothing matches")); await p.fill("#jobFind", "");
  await p.locator("[data-all]").first().click(); ok(await p.evaluate(() => !!document.activeElement?.dataset.app) && await p.locator("#cols section .row").count() > 17, t("Show all opens the group and moves on to the first new one"));
  // The month-quiet question is on Today even with a dozen others waiting.
  await nav(p, "today");
  const q = p.locator('#plan .loop[data-of="quiet-jobs"]'); ok(/Close the 20 jobs that have been quiet/.test(await q.innerText()), t("quiet jobs are one question")); await shot(p, name + "-quiet");
  await q.getByText("Let me pick").click(); ok(await p.locator("#picking .loop").count() === 20 && await hash(p) === "#jobs", t("picking lists each one"));
  await p.locator("#picking .loop").first().getByText("Close it").click(); ok(await left() === 1 && await p.evaluate(() => !!document.activeElement.closest("#picking")), t("each can be closed on its own")); await p.click("[data-picked]"); ok(await p.locator("#picking").count() === 0, t("Done puts the list back"));
  await nav(p, "today"); await q.getByText("Close them").click(); ok(await left() === 20 && /19 quiet jobs closed/.test(await p.innerText("#plan")), t("all closed at once")); await p.click("#undoBtn"); ok(await left() === 1, t("one Undo brings them all back"));
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
/** The designer's review: what a saved job already knows isn't asked again. */
async function known(b, name, ctx) {
  const p = await open(b, ctx, { seed: SEED(), hash: "#job/c3/apply" }), t = (m) => `${name}: ${m}`;
  ok(/^Sent /.test(await p.innerText("#jobStep h2")) && await p.locator("#jobStep textarea").count() === 0, t("a sent job leads with when it went out")); await shot(p, name + "-sent");
  await p.click('[data-j="boxes"]'); await p.waitForSelector("#jobStep .paper"); ok(true, t("with the posting and history saved, writing one anyway is one press"));
  await nav(p, "jobs"); await p.click('#cols [data-app="d4"]'); await p.click('[data-j="boxes"]'); ok(await p.isVisible("#jPosting") && !(await p.isVisible("#jResume")) && await p.evaluate(() => document.activeElement.id) === "jPosting", t("otherwise it asks only for what's missing")); await nav(p, "jobs"); await p.click('#cols [data-app="c3"]');
  await p.locator("#askBtn:visible, #askTab:visible").first().click(); ok(/about this job/.test(await p.innerText("#askEmpty")) && /Cover letter/.test(await p.innerText("#minichips")), t("Ask fits the job and the step")); await p.click("#clearAbout"); ok(/about your search/.test(await p.innerText("#askEmpty")), t("and goes back when the job is taken off")); await p.click("#askClose"); await p.waitForTimeout(150);
  await p.evaluate(() => { window.__failNext = "invalid_json"; }); await p.locator("#jobNow").getByText("Nothing yet").click(); await p.waitForSelector('#jobNow [data-nudge="again"]'); ok(/Harbor Health follow-up didn't get written/.test(await p.innerText("#jobNow")) && !/here's a follow-up/.test(await p.innerText("#jobNow")), t("a failed follow-up says so")); await shot(p, name + "-nofollowup");
  await p.click('#jobNow [data-nudge="again"]'); await p.waitForSelector('#jobNow [data-nudge="copy"]'); ok(/Is there anything more/.test(await p.innerText("#jobNow")), t("Try again writes it"));
  await nav(p, "jobs"); await p.click('#cols [data-app="b2"]'); await p.click('#jobStep [data-q="practice"]'); ok(await p.isHidden("#ivRole") && await p.isHidden("#ivField") && await p.isHidden("#ivPosting"), t("practice asks nothing the job knows, and shows no sample")); ok(await p.evaluate(() => document.querySelector("#ivStart").getBoundingClientRect().bottom <= innerHeight), t("Start is on screen")); await shot(p, name + "-practice", false);
  await p.click("#ivMore summary"); ok(await p.isVisible("#ivPosting") && await p.isHidden("#ivResumeText"), t("only the missing posting is offered"));
  await p.locator("#askBtn:visible, #askTab:visible").first().click(); ok(!/Cover letter/.test(await p.innerText("#minichips")) && /Thank-you/.test(await p.innerText("#minichips")), t("the interview step has its own suggestions"));
  const ask = "#askBtn:visible, #askTab:visible", shut = async () => { await p.click("#askClose"); await p.waitForTimeout(150); };
  await shut(); await nav(p, "jobs"); await p.click('#cols [data-app="b2"]'); if (await p.isVisible("#liveDone")) await p.click("#liveDone"); await p.click('#jobStep [data-q="debrief"]'); ok(/Jot what they asked/.test(await p.innerText("#composerTop")) && await p.isHidden("#minichips") && /My notes: $/.test(await p.inputValue("#input")), t("Debrief says what to do")); ok(await p.evaluate(() => document.querySelector("#clearCmd").getBoundingClientRect().height) >= 36, t("the tag's × is big enough")); ok(await p.evaluate(() => { const u = document.querySelector("#undo").getBoundingClientRect(), c = document.querySelector("#composer").getBoundingClientRect(); return !u.height || u.bottom <= c.top || u.right <= c.left; }), t("Undo never covers what they're typing")); await shot(p, name + "-debrief", false); await shut();
  await p.locator(ask).first().click(); ok(await p.inputValue("#input") === "" && !(await p.$("#clearCmd")) && await p.isVisible("#minichips"), t("an untouched Debrief is gone after closing Ask"));
  await shut(); await p.click('#jobStep [data-q="debrief"]'); await p.locator("#input").press("End"); await p.locator("#input").pressSequentially("they asked about rosters"); await shut(); await nav(p, "today"); await p.locator(ask).first().click(); ok(await p.inputValue("#input") === "" && !(await p.$("#clearCmd")), t("notes for one job don't follow into another question")); await shut();
  await nav(p, "jobs"); await p.click('#cols [data-app="b2"]'); await p.locator(ask).first().click(); ok(/asked about rosters/.test(await p.inputValue("#input")) && /Debrief/.test(await p.innerText("#composerTop")), t("they wait with that job")); await p.click("#clearCmd"); await p.fill("#input", ""); await shut();
  await nav(p, "jobs"); await p.click('#cols [data-app="a1"]'); ok(await p.locator("#jobNow").getByText("Weigh the offer").count() === 0 && await wide(p) <= 0, t("the offer page offers each thing once")); await shot(p, name + "-offer"); await p.click('#jobStep [data-q="offer"]'); ok(await p.isHidden("#ofCompany") && await p.isHidden("#ofField") && await p.isVisible("#ofAsk"), t("the call asks only what's missing"));
  await nav(p, "you"); ok(await p.getByText("Delete everything", { exact: true }).count() === 1, t("one Delete everything"));
  ok(!p.errs.length, t("no errors " + p.errs.join(" | "))); await p.context().close();
}
(async () => {
  const b = await chromium.launch(); const run = (n, f) => f().catch((e) => ok(false, `${n} crashed: ${String(e.message).split("\n").slice(0, 4).join(" ")}`));
  const D = { viewport: { width: 1280, height: 900 } }, P = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, colorScheme: "dark" };
  await Promise.all([run("today", () => today(b, "today", D)), run("phone today", () => today(b, "ptoday", P)), run("wide", () => places(b, "wide", D)), run("phone", () => places(b, "phone", P)), run("record", () => record(b)), run("first", () => first(b, "first", D)), run("phone first", () => first(b, "pfirst", P)), run("many", () => many(b, "many", D)), run("phone many", () => many(b, "pmany", P)), run("known", () => known(b, "known", D)), run("phone known", () => known(b, "pknown", P))]);
  await b.close();
})();
