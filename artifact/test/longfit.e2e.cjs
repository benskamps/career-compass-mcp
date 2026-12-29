// A fit check whose answers run long, as live Claude's do: node artifact/test/longfit.e2e.cjs "$PWD/artifact/dist/index.html" [folder]
const { chromium } = require("playwright"); const path = require("path");
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const FIT = { role: "Head Pastry Chef", company: "Juniper Hotel", verdict: "long shot", why: "The posting asks for eight years running a hotel pastry kitchen and a formal culinary diploma, and your résumé shows front desk and events work at two small inns, with no kitchen, baking or food safety history anywhere in it.",
  knockouts: [{ req: "Culinary diploma or an equivalent apprenticeship in pastry, baking or confectionery work", status: "unknown", note: "Your résumé lists no diploma. The posting accepts an apprenticeship instead, and a recruiter would have to decide whether your weekend baking classes come anywhere near that. [confirm: any formal pastry training that you finished and could show a certificate for]" }, { req: "Food safety certificate", status: "unknown", note: "The posting names a food safety certificate and your résumé is silent on it. Some hotels let new staff earn one in the first month, and some will not interview without it. Do you hold a current food safety certificate, and when does it run out?" }],
  musts: [{ req: "Plans large events", status: "meets", proof: "“Ran 60 weddings a season at Lakeside Inn”" }, { req: "Orders stock to a budget", status: "unclear", proof: "The line “Kept the linen budget” is close. Reword it to name what you ordered, if you did the ordering. [confirm: any food ordering]" }, { req: "Laminated doughs", status: "missing", proof: "" }],
  gaps: [{ gap: "No professional kitchen, pastry or bakery experience of any kind, and no food safety certificate, which the posting puts at the top of its list of requirements", fix: "Do not claim it. If you have baked for paying guests, say so plainly [confirm: any paid baking]. The wedding work is the closest thing you have, because it shows you can deliver on a fixed date. Otherwise ask about assistant roles in the same kitchen." }, { gap: "Diploma", fix: "Answer the diploma question exactly as it is." }], next: "Decide whether to apply." };
(async () => {
  const b = await chromium.launch();
  for (const [name, ctx] of [["desktop", { viewport: { width: 1134, height: 960 }, colorScheme: "dark" }], ["phone", { viewport: { width: 360, height: 780 } }]]) {
    const c = await b.newContext({ reducedMotion: "reduce", ...ctx }), p = await c.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") }); await p.addInitScript((f) => { localStorage.setItem("cc-look", "briefing"); window.__json = () => f; }, FIT);
    await p.goto("file://" + process.argv[2]); await p.waitForFunction(() => document.querySelector(".view.on h1")); await p.click(".doors a >> nth=0");
    await p.fill("#postingText", "Juniper Hotel is hiring a Head Pastry Chef. ".repeat(8)); await p.fill("#resumeText", "Alex Rivera (fictional). Front desk and events, Lakeside Inn. ".repeat(8)); await p.click("#checkFit");
    await p.waitForSelector("#jobStep .vword"); const t = await p.innerText("#jobStep");
    ok(!t.includes("…"), name + ": nothing is cut off"); ok(!/\[confirm/i.test(t) && /\(check: any paid baking\)/.test(t), name + ": no raw [confirm] notes");
    ok(/two biggest gaps/i.test(t) && !/gaps to fix/i.test(t), name + ": a long shot's gaps aren't called fixable");
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ": no sideways scroll"); ok(!errs.length, name + ": no errors " + errs.join());
    if (process.argv[3]) await p.screenshot({ path: path.join(process.argv[3], `longfit-${name}.png`), fullPage: true });
  }
  await b.close();
})();
