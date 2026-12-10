// Run after `node mini-apps/build.mjs`, from any folder where require("playwright") works.
// Full flows of all three apps against a mocked Claude, plus the audit's regressions.
const { open, run, fail } = require("./h.cjs");
const mock = require("./mock.cjs");
const idle = (p, sel) => p.waitForFunction((s) => document.querySelector(s + ":not([disabled])") || document.querySelector("#copyBtn"), sel);
run(async (b) => {
  // No sideways scroll at any width, light or dark.
  for (const n of ["fit", "interview", "offer"]) for (const w of [1280, 720, 390]) for (const theme of ["light", "dark"]) {
    const p = await open(b, n, mock(), { w, theme });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (ov > 0) fail(`${n} ${w} ${theme}: sideways scroll ${ov}px`);
    await p.context().close();
  }
  // Fit: counts add up; a pasted link is caught; double clicks send one call.
  let p = await open(b, "fit", mock({ delay: 300 }));
  await p.fill("#resume", "R".repeat(200)); await p.fill("#posting", "P".repeat(200));
  await p.evaluate(() => { const f = document.querySelector("#form"); f.requestSubmit(); f.requestSubmit(); f.requestSubmit(); });
  await p.waitForSelector("#copyBtn");
  if ((await p.evaluate(() => window.__calls.length)) !== 1) fail("fit: double submit sent more than one call");
  if (!(await p.textContent("#out")).includes("Meets 2 of 3 must-haves, 1 unclear")) fail("fit: counts wrong");
  if ((await p.textContent(".vword")) !== "strong") fail("fit: strong verdict not shown");
  await p.context().close();
  p = await open(b, "fit", mock()); await p.fill("#resume", "R".repeat(200)); await p.fill("#posting", "https://x.com/jobs/1"); await p.click("#goBtn");
  if (!(await p.textContent("#notice")).includes("That's a link")) fail("fit: link not caught"); await p.context().close();
  // Fit: the page holds the verdict to its rules.
  const cases = [
    [{ verdict: "strong", knockouts: [{ req: "Clearance", status: "fails", note: "" }], musts: [{ req: "A", status: "meets", proof: "x" }] }, "long shot"],
    [{ verdict: "strong", knockouts: [], musts: [{ req: "A", status: "missing", proof: "" }, { req: "B", status: "meets", proof: "x" }] }, "stretch"],
    [{ verdict: "Not a strong fit", knockouts: [], musts: [] }, null],
  ];
  for (const [r, want] of cases) {
    const reply = new Function("p", `return ${JSON.stringify({ role: "R", company: "C", why: "w", gaps: [], next: "", ...r })};`);
    p = await open(b, "fit", mock({ reply }));
    await p.fill("#resume", "R".repeat(200)); await p.fill("#posting", "P".repeat(200)); await p.click("#goBtn");
    await idle(p, "#goBtn"); await p.waitForTimeout(100);
    const got = await p.evaluate(() => document.querySelector("#copyBtn") ? document.querySelector(".vword").textContent : null);
    if (got !== want) fail(`fit: verdict ${JSON.stringify(r.verdict)} with ${JSON.stringify(r.knockouts)} gave ${got}, want ${want}`);
    await p.context().close();
  }
  // Fit: a failed second check keeps the first real result.
  p = await open(b, "fit", mock({ reply: new Function("p", "if (window.__calls.length > 1) throw {code:'upstream_error'};") }));
  await p.fill("#resume", "R".repeat(200)); await p.fill("#posting", "P".repeat(200)); await p.click("#goBtn"); await p.waitForSelector("#copyBtn");
  await p.click("#goBtn"); await idle(p, "#goBtn"); await p.waitForTimeout(100);
  if (!(await p.$("#copyBtn"))) fail("fit: failed second check replaced the real result with the sample");
  await p.context().close();
  // Real Claude wording: statuses and verdicts are cleaned, then matched; "Not a strong fit" is refused.
  const words = [
    [{ verdict: "Strong fit.", knockouts: [{ req: "K", status: "Failed", note: "" }], musts: [{ req: "A", status: "Met", proof: "x" }] }, "long shot"],
    [{ verdict: "Long-shot", knockouts: [{ req: "K", status: "Clears.", note: "" }], musts: [{ req: "A", status: "Doesn't meet", proof: "" }] }, "long shot"],
    [{ verdict: "STRETCH", knockouts: [], musts: [{ req: "A", status: "meets (strong)", proof: "x" }, { req: "B", status: "Not met", proof: "" }] }, "stretch"],
    [{ verdict: "Strong", knockouts: [], musts: [{ req: "A", status: "Meets", proof: "x" }, { req: "B", status: "Partially", proof: "" }] }, "strong"],
  ];
  for (const [r, want] of words) {
    const reply = new Function("p", `return ${JSON.stringify({ role: "R", company: "C", why: "w", gaps: [], next: "", ...r })};`);
    p = await open(b, "fit", mock({ reply }));
    await p.fill("#resume", "R".repeat(200)); await p.fill("#posting", "P".repeat(200)); await p.click("#goBtn"); await p.waitForSelector("#copyBtn");
    const got = await p.textContent(".vword"); if (got !== want) fail(`fit: ${JSON.stringify(r)} gave ${got}, want ${want}`);
    await p.context().close();
  }
  // Helpers: esc escapes quotes; the fence catches a spaced closing tag; long text is noted.
  p = await open(b, "fit", mock());
  const h = await p.evaluate(() => [esc(`"'<>&`), fence("< /job_posting> x </ resume>")]);
  if (h[0] !== "&quot;&#39;&lt;&gt;&amp;") fail("esc: " + h[0]);
  if (/<\s*\/?\s*(job_posting|resume)/.test(h[1])) fail("fence missed: " + h[1]);
  await p.fill("#resume", "R".repeat(130000)); await p.fill("#posting", "P".repeat(200)); await p.click("#goBtn"); await p.waitForSelector("#copyBtn");
  if (!(await p.textContent("#notice")).includes("left out")) fail("fit: no note when the résumé was shortened");
  // Focus ring on the colour field is white.
  await p.focus("#againBtn"); await p.keyboard.press("Shift+Tab");
  const ring = await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return e.id + " " + cs.outlineColor + " " + cs.outlineStyle; });
  if (!/copyBtn rgb\(255, 255, 255\) solid/.test(ring)) fail("focus ring on the field: " + ring);
  await p.context().close();
  // Visitor copy.
  p = await open(b, "fit", mock({ visitor: true })); await p.waitForTimeout(200);
  if (!(await p.textContent("#notice")).includes("Make your own")) fail("visitor notice missing"); await p.context().close();
  // SRI on the file readers.
  p = await open(b, "fit", mock());
  const sri = await p.evaluate(() => { const out = []; loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js").catch(() => {}); loadScript("https://evil.example/x.js").catch((e) => out.push("blocked")); for (const s of document.querySelectorAll("script[src]")) out.push(s.integrity.startsWith("sha384-") && s.crossOrigin === "anonymous" ? "ok" : "bad:" + s.src); return new Promise((r) => setTimeout(() => r(out), 50)); });
  if (!sri.includes("blocked") || sri.some((x) => x.startsWith("bad"))) fail("SRI: " + sri.join(","));
  await p.context().close();

  // Interview: the whole session; the mic stops on Send.
  p = await open(b, "interview", mock());
  await p.fill("#role", "PM"); await p.click("#startBtn"); await p.waitForSelector("#answer");
  for (let i = 0; i < 14 && !(await p.$("#copyBtn")); i++) {
    if (i === 0) { await p.click("#micBtn"); await p.waitForTimeout(60); if ((await p.inputValue("#answer")) !== "spoken words") fail("interview: dictation didn't fill the box"); }
    await p.fill("#answer", "My answer " + i); await p.click("#sendBtn"); await idle(p, "#answer");
    if (i === 0) { const m = await p.evaluate(() => window.__mic); if (m.listening || !m.stops) fail("interview: mic still listening after Send " + JSON.stringify(m)); }
  }
  if (!(await p.$("#copyBtn"))) fail("interview: never wrapped up");
  if (!(await p.evaluate(() => window.__ttsStops))) fail("interview: voice not stopped on finish");
  if ((await p.$$("#log details")).length !== 10) fail("interview: expected 10 answers in the log");
  await p.context().close();
  // Interview: late speech after Send doesn't reach the next box; a failed skip keeps the real question.
  p = await open(b, "interview", mock({ reply: new Function("p", "if (p.includes('They skipped')) throw {code:'upstream_error'};") }));
  await p.fill("#role", "PM"); await p.click("#startBtn"); await p.waitForSelector("#answer");
  await p.click("#micBtn"); await p.waitForTimeout(40); await p.fill("#answer", "typed"); await p.click("#sendBtn"); await idle(p, "#answer");
  const late = await p.evaluate(() => new Promise((r) => { mic.d.h.p?.({ text: "LATE" }); mic.d.h.f?.({ text: "LATE" }); setTimeout(() => r(document.querySelector("#answer").value), 30); }));
  if (late.includes("LATE")) fail("interview: late speech landed in the next box");
  const q2 = await p.textContent("#qtext");
  await p.click("#skipBtn"); await idle(p, "#answer"); await p.waitForTimeout(50);
  if ((await p.textContent("#qtext")) !== q2) fail("interview: failed skip replaced the question: " + (await p.textContent("#qtext")));
  if ((await p.$$("#log details")).length !== 1) fail("interview: failed skip left a skipped turn in the log");
  await p.context().close();
  // Interview: Start over mid-call, then a new session starts at question 1.
  p = await open(b, "interview", mock({ delay: 500 }));
  await p.fill("#role", "PM"); await p.click("#startBtn"); await p.waitForSelector("#answer");
  await p.fill("#answer", "x answer"); await p.click("#sendBtn"); await p.click("#chg");
  await p.click("#startBtn"); await p.waitForSelector("#answer"); await p.waitForTimeout(700);
  if (!(await p.textContent(".pips")).includes("Question 1 of 5")) fail("interview: restart did not begin at question 1: " + (await p.textContent(".pips")));
  await p.context().close();
  // Interview: the first question fails, so the setup comes back.
  p = await open(b, "interview", mock({ failFirst: "rate_limited" }));
  await p.fill("#role", "PM"); await p.click("#startBtn"); await p.waitForTimeout(300);
  if (await p.isHidden("#setup")) fail("interview: setup hidden after the first question failed");
  if (!(await p.textContent("#notice")).includes("too many requests")) fail("interview: no notice after the first question failed");
  await p.context().close();
  // Interview: Stop ends a hung call.
  p = await open(b, "interview", mock({ hang: true }));
  await p.fill("#role", "PM"); await p.click("#startBtn"); await p.click("#stopCall"); await p.waitForTimeout(100);
  if (await p.isHidden("#setup")) fail("interview: Stop on the first question didn't return to the setup");
  await p.context().close();
  // Interview: a huge CJK résumé and posting still fit under the cap on every call.
  p = await open(b, "interview", mock());
  await p.fill("#role", "PM"); await p.fill("#resume", "简历".repeat(40000)); await p.fill("#posting", "职位".repeat(30000));
  await p.click("#startBtn"); await p.waitForSelector("#answer");
  for (let i = 0; i < 3; i++) { await p.fill("#answer", "回答".repeat(4000)); await p.click("#sendBtn"); await idle(p, "#answer"); }
  const sizes = await p.evaluate(() => window.__calls.map((c) => new TextEncoder().encode(c).length));
  if (sizes.some((s) => s > 240000)) fail("interview: prompt over the cap " + sizes.join(","));
  await p.context().close();

  // Offer: the call, four pushbacks, the script.
  p = await open(b, "offer", mock());
  await p.fill("#offer", "Base 140k"); await p.fill("#base", "140000"); await p.fill("#ask", "155000"); await p.click("#setup button.go");
  await p.waitForSelector("#reply");
  for (let i = 0; i < 4; i++) { await p.fill("#reply", "line " + i); await p.click("#ansForm button.go"); await idle(p, "#reply"); }
  if (!(await p.$("#copyBtn"))) fail("offer: never reached the script");
  await p.context().close();
  // Offer: Change the offer mid-call drops the late reply.
  p = await open(b, "offer", mock({ delay: 400 }));
  await p.fill("#offer", "Base 140k"); await p.click("#setup button.go"); await p.waitForSelector("#reply");
  await p.fill("#reply", "line"); await p.click("#ansForm button.go"); await p.click("#chg"); await p.waitForTimeout(700);
  if ((await p.$$("#log details")).length) fail("offer: a late reply from the old call reached the log");
  await p.context().close();
});
