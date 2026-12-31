// The daily search in the page, with a mocked claude.ai. Every person, company and posting is invented.
//   node artifact/test/daily.e2e.cjs "$PWD/artifact/dist/index.html" [folder for screenshots]
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const file = process.argv[2], shots = process.argv[3]; let base = "";
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const U = "data/users/u1/", TOK = "11111111-2222-3333-4444-555555555555";
const mock = () => {
  const T = (o) => ({ content: [{ type: "text", text: JSON.stringify(o) }] }), names = ["create_trigger", "update_trigger", "delete_trigger", "list_triggers", "list_environments"];
  const mcp = {
    listTools: async () => ({ servers: [...["Dice", ...(window.__more || [])].map((server) => ({ server, tools: [{ name: "search_jobs" }] })), ...(window.__noTasks ? [] : [{ server: "Claude Code Remote", tools: names.map((name) => ({ name })) }])] }),
    describeTool: async () => { throw { code: "not_in_manifest" }; },
    callTool: async (s, t, i) => {
      (window.__calls ||= []).push([s, t, i]); if (window.__fail?.[t]) throw { code: window.__fail[t] }; const no = t === "create_trigger" && window.__refuse?.(i.connectors); if (no) throw window.__bare ? { code: "tool_error", message: "", result: { content: [{ type: "text", text: no }] } } : { code: "tool_error", message: no };
      if (t === "list_environments") return T({ environments: window.__envs || [{ environment_id: "env_pc", kind: "bridge", name: "Default", state: "active" }, { environment_id: "env_cloud", kind: "anthropic_cloud", name: "Default", state: "active" }] });
      if (t === "list_triggers") return T({ triggers: window.__tasks || [] });
      if (t === "create_trigger") return T({ trigger: { id: "trig_new1" } }); return T({ ok: true });
    },
  };
  const s0 = async () => ({ text: "{}", sources: [] }); s0.limits = async () => ({ webSearch: { maxSearches: 5 }, tools: { maxCount: 16 } });
  s0.json = async (p) => { (window.__prompts ||= []).push(p); if (p.startsWith("Plan a job")) return { roles: ["Ferry Operations Manager"], place: "", other: [["Marine Operations"]] };
    if (p.startsWith("Compare one")) return { jobs: [...p.matchAll(/Posting (\d): <untrusted>/g)].map(([, n]) => ({ n: +n, needs: [{ need: "Crew leadership", lines: [2] }], why: "You led a crew of 31.", sure: false })) }; return {}; };
  const was = window.claude.use; window.claude = { use: async (n) => (n === "mcp" ? (window.__noMcp ? null : mcp) : n === "sample" ? s0 : was(n)) };
};
const career = { profile: { name: "Pat Doe" }, experience: [{ company: "Gullwing Lines", role: "Ferry Supervisor", startDate: "2018", endDate: "2024", achievements: [{ metric: "Led a crew of 31" }] }], projects: [{ name: "Tide board", description: "A sailing board", outcomes: ["Cut missed sailings by half"] }] };
const data = (finds) => ({ [U + "cc-data"]: { v: { career, pipeline: { lastUpdated: "2026-12-20T00:00:00Z", applications: [{ id: "a1", company: "Kept Boats", role: "Harbor Lead", status: "discovered", dateDiscovered: "2026-12-20" }] }, journal: [], privacy: {}, ...(finds ? { finds } : {}) }, rev: 1 } });
const want = { want: { roles: "Ferry Operations Manager", modes: ["remote"], days: 30, auto: false, src: {} }, passed: ["passed boats|deckhand"], jobs: {} };
const on = { v: { on: true, token: TOK, task: "trig_old1", at: "5:17", tz: "America/New_York", taken: "", since: new Date(Date.now() - 864e5).toISOString() } };
const job = (title, company, more) => ({ site: "dice", title, company, location: "Remote", mode: "remote", link: "https://www.dice.com/job-detail/1", about: "Runs ferries", posted: new Date().toISOString().slice(0, 10), ...more });
const finds = (jobs, more) => ({ v: { token: TOK, ranAt: new Date(Date.now() - 36e5).toISOString(), sites: [{ site: "dice", ok: true }, { site: "indeed", ok: false }], jobs, ...more } });
async function open(b, ctx, seed, init) {
  const c = await b.newContext({ reducedMotion: "reduce", ...ctx }); c.setDefaultTimeout(9000); const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
  await p.addInitScript((s) => { window.__seedDocs = s; }, seed); await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") }); await p.addInitScript(mock); if (init) await p.addInitScript(init);
  await p.goto(base + "#find"); await p.waitForSelector("#findBody > *"); await p.waitForTimeout(900); return p;
}
const doc = (p, k) => p.evaluate((x) => window.__docs.get(x)?.v, U + k), calls = (p, t) => p.evaluate((x) => (window.__calls || []).filter((c) => c[1] === x).map((c) => c[2]), t), text = (p) => p.innerText("#findDaily");
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(path.dirname(file), q.url === "/" ? "index.html" : q.url.split("?")[0]); fs.existsSync(f) ? r.end(fs.readFileSync(f)) : (r.statusCode = 404, r.end()); }).listen(0); base = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  for (const [name, ctx] of [["desktop", { viewport: { width: 1280, height: 900 } }], ["phone", { viewport: { width: 360, height: 740 }, colorScheme: "dark" }]]) {
    const p = await open(b, ctx, data(want)), t = (m) => `${name}: ${m}`;
    ok(/paid plan/.test(await text(p)) && /never applies/.test(await text(p)), t("says what it needs and what it won't do before it is turned on")); if (shots) await p.screenshot({ path: `${shots}/daily-off-${name}.png`, fullPage: true });
    await p.click("[data-daily=on]"); await p.waitForSelector("[data-daily=off]"); const [c] = await calls(p, "create_trigger"), s = await doc(p, "cc-daily");
    ok(c.environment_id === "env_cloud" && c.create_new_session_on_fire === true && /^CRON_TZ=\S+ \d+ 5 \* \* \*$/.test(c.cron_expression) && JSON.stringify(c.connectors) === '["Dice"]', t("one task a day, in the cloud, with only the connected job sites"));
    ok(s.on && s.task === "trig_new1" && c.prompt.includes(s.token), t("the task and the page share one token"));
    ok(s.titles[0].title === "Ferry Operations Manager" && s.modes[0] === "remote" && s.skip.includes("kept boats|harbor lead") && s.skip.includes("passed boats|deckhand") && !/crew of 31|Pat Doe|Gullwing/.test(JSON.stringify(s) + c.prompt), t("it gets the search and what to skip, never the history"));
    ok(/first look is tomorrow/.test(await text(p)), t("says when it first looks")); if (shots) await p.screenshot({ path: `${shots}/daily-on-${name}.png`, fullPage: true });
    await p.click("[data-f=form]").catch(() => {}); await p.fill("#fdRoles", "Harbor Planner"); await p.dispatchEvent("#fdRoles", "change"); await p.waitForTimeout(1900); ok((await doc(p, "cc-daily")).titles[0].title === "Harbor Planner", t("a changed search reaches the task"));
    await p.click("[data-daily=off]"); await p.waitForSelector("[data-daily=on]"); ok((await calls(p, "update_trigger")).at(-1).enabled === false && (await doc(p, "cc-daily")).on === false, t("one press turns it off"));
    await p.click("[data-daily=on]"); await p.waitForSelector("[data-daily=off]"); ok((await calls(p, "create_trigger")).length === 1 && (await calls(p, "update_trigger")).at(-1).enabled === true, t("turning it on again uses the same task"));
    ok(!p.errs.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t("no errors, nothing wider than the screen")); await p.context().close();
  }
  { const p = await open(b, {}, { ...data(want), [U + "cc-daily"]: on, [U + "cc-daily-finds"]: finds([job("Ferry Operations Manager", "Tidewater"), job("Harbor Lead", "Kept Boats"), job("Deckhand", "Passed Boats"), job("Dock Boss", "Onsite Inc", { mode: "on-site", location: "Boise, ID" }), job("Old Job", "Dusty", { posted: "2020-01-01" }), job(`<img src=x onerror="window.__pwn=1">`, "Evil", { link: "javascript:alert(1)" })]) });
    await p.waitForFunction(() => /You led a crew of 31/.test(document.querySelector("#findBody").innerText)); const body = await p.innerText("#findBody");
    ok(/Tidewater/.test(body) && !/Kept Boats|Passed Boats|Onsite Inc|Dusty/.test(body), "opening the page: new jobs are in, without saved, passed, on-site or old ones"); ok(!await p.evaluate(() => window.__pwn) && !await p.$('#findBody a[href^="javascript"]'), "a listing can't run code or link anywhere but https");
    ok(/2 new jobs/.test(await text(p)) && /Indeed didn't answer/.test(await text(p)), "says what the last look found, and who didn't answer"); await p.waitForTimeout(4500); ok((await doc(p, "cc-daily")).taken === (await doc(p, "cc-daily-finds")).ranAt && Object.keys((await doc(p, "cc-data")).finds.jobs).length === 2, "saved with their jobs, then marked as taken");
    ok((await p.evaluate(() => window.__prompts.find((x) => x.startsWith("Compare one")))).includes("Cut missed sailings by half"), "a project's results count as proof"); if (shots) await p.screenshot({ path: `${shots}/daily-found.png`, fullPage: true });
    await p.evaluate(() => { location.hash = "#you"; }); await p.click("#pvWipe"); await p.click(".modal .btn:not(.ghost), dialog .btn:not(.ghost)").catch(() => {}); await p.waitForTimeout(900);
    ok((await calls(p, "delete_trigger"))[0]?.trigger_id === "trig_old1" && !await doc(p, "cc-daily") && !await doc(p, "cc-daily-finds"), "delete everything removes the task and both records"); ok(!p.errs.length, "no errors while taking them in: " + p.errs.join()); await p.context().close(); }
  { const p = await open(b, {}, { ...data(want), [U + "cc-daily"]: on, [U + "cc-daily-finds"]: finds([job("Boss", "Stranger")], { token: "someone-else" }) }); ok(!/Stranger/.test(await p.innerText("#findBody")), "finds without the right token are ignored"); await p.context().close(); }
  { const old = JSON.parse(JSON.stringify(on)); old.v.since = new Date(Date.now() - 4 * 864e5).toISOString(); const p = await open(b, {}, { ...data(want), [U + "cc-daily"]: old }); ok(/missed a day/.test(await text(p)), "says so when it has stopped running"); await p.context().close(); }
  { const p = await open(b, {}, data(want), () => { window.__fail = { create_trigger: "approval_required" }; }); await p.click("[data-daily=on]"); await p.waitForSelector("#findDaily [role=alert]"); ok(/didn't allow/.test(await text(p)) && (await doc(p, "cc-daily")).on === false && await p.$("[data-daily=on]"), "a refused approval leaves it off, and says so"); await p.context().close(); }
  { const p = await open(b, {}, data(want), () => { window.__more = ["Indeed"]; window.__refuse = (c) => c.includes("Indeed") && JSON.stringify({ error: { message: "Could not resolve connector: Indeed" } }); }); await p.click("[data-daily=on]"); await p.waitForSelector("[data-daily=off]"); const s = await doc(p, "cc-daily"), c = await calls(p, "create_trigger");
    ok(c.length === 2 && JSON.stringify(c[1].connectors) === '["Dice"]' && s.task === "trig_new1" && !s.sites.includes("indeed") && s.refused === "Could not resolve connector: Indeed" && /Indeed couldn't be added[^“]*“Could not resolve connector: Indeed”/.test(await text(p)), "a job site that can't be reached is left out, and says so"); if (shots) await p.screenshot({ path: `${shots}/daily-without.png`, fullPage: true });
    await p.evaluate(() => { window.__refuse = null; }); await p.click("[data-daily=off]"); await p.click("[data-daily=on]"); await p.waitForSelector("[data-daily=off]"); ok((await calls(p, "delete_trigger")).length === 1 && (await calls(p, "create_trigger")).at(-1).connectors.length === 2 && !/couldn't be added/.test(await text(p)) && (await doc(p, "cc-daily")).sites.includes("indeed"), "off and on again adds it back, with one task"); await p.context().close(); }
  { const p = await open(b, {}, data(want), () => { window.__more = ["Indeed", "ZipRecruiter"]; window.__bare = true; window.__refuse = (c) => c.includes("Indeed") && "Invalid request"; }); await p.click("[data-daily=on]"); await p.waitForSelector("[data-daily=off]"); ok(JSON.stringify((await calls(p, "create_trigger")).at(-1).connectors) === '["Dice","ZipRecruiter"]' && /Indeed couldn't be added[^“]*“Invalid request”/.test(await text(p)), "when the refusal names no site, only the one in the way is left out"); await p.context().close(); }
  { const p = await open(b, {}, data(want), () => { window.__refuse = () => "Daily limit <b>reached</b>"; }); await p.click("[data-daily=on]"); await p.waitForSelector("#findDaily [role=alert]"); ok(/It said: “Daily limit <b>reached<\/b>”/.test(await text(p)) && (await calls(p, "create_trigger")).length === 2 && (await doc(p, "cc-daily")).on === false, "any other refusal shows Claude's own words, as plain text"); await p.context().close(); }
  { const p = await open(b, {}, data(want), () => { window.__envs = []; }); await p.click("[data-daily=on]"); await p.waitForSelector("#findDaily [role=alert]"); ok(/no cloud space/.test(await text(p)) && !(await calls(p, "create_trigger")).length, "with nowhere to run it, says what to do"); await p.context().close(); }
  { const p = await open(b, {}, { ...data(want), [U + "cc-daily"]: { v: { ...on.v, on: false, task: "" } } }, () => { window.__tasks = [{ id: "trig_lost", prompt: "11111111-2222-3333-4444-555555555555" }]; }); await p.click("[data-daily=on]"); await p.waitForSelector("[data-daily=off]"); ok(!(await calls(p, "create_trigger")).length && (await doc(p, "cc-daily")).task === "trig_lost", "a task from an earlier try is found, not doubled"); await p.context().close(); }
  { const p = await open(b, {}, data(want), () => { window.__noTasks = true; }); ok(/your own copy/.test(await text(p)) && !await p.$("[data-daily=on]"), "where tasks aren't available, says how to get them"); await p.context().close(); }
  { const p = await open(b, {}, { ...data(want), [U + "cc-daily"]: on }, () => { window.__fail = { update_trigger: "timeout" }; }); await p.click("[data-daily=off]"); await p.waitForSelector("#findDaily [role=alert]"); ok(/It's off/.test(await text(p)) && (await doc(p, "cc-daily")).on === false, "off holds even when the task can't be reached"); await p.context().close(); }
  await b.close(); srv.close();
})().catch((e) => { console.log("FAIL " + e.message); process.exit(1); });
