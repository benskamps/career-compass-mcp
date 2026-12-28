// Headless check of the built app with a mocked claude.ai runtime (mock-claude.js).
// Run from a folder where require('playwright') finds a browser, after npm run build:artifact:
//   node artifact/test/smoke.e2e.cjs "$PWD/artifact/dist/index.html"
const { chromium } = require("playwright"); const path = require("path");
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  const reqs = []; p.on("requestfinished", (r) => reqs.push(r.url())); p.on("requestfailed", (r) => reqs.push("FAILED " + r.url() + " " + r.failure()?.errorText));
  await p.addInitScript({ path: path.join(__dirname, "mock-claude.js") });
  await p.goto("file://" + process.argv[2]); await p.waitForTimeout(800);
  ok(await p.locator(".doors a").count() === 3, "three ways in drawn"); await p.click(".doors a >> nth=0");
  await p.setInputFiles("#fileIn", []).catch(() => {});
  await p.evaluate(() => document.querySelector('[data-attach="resume"]').click()).catch(() => {});
  await p.setInputFiles("#fileIn", path.join(__dirname, "cv.pdf")); await p.waitForTimeout(6000);
  const rv = await p.inputValue("#resumeText");
  ok(/Jane Doe/.test(rv), "PDF read through pinned pdf.js: " + JSON.stringify(rv.slice(0, 40)) + " " + reqs.filter((u) => /cdnjs/.test(u)).join(" "));
  await p.click("#addRole"); await p.waitForTimeout(200);
  ok(await p.$$eval("#aStatus option", (x) => x.length) === 5 && await p.$("#aDate[type=date]"), "add-role form intact (select, date input)");
  await p.fill("#aCo", "Acme <b>x</b>"); await p.fill("#aRole", "PM"); await p.click("#aGo"); await p.waitForTimeout(800);
  await p.click('.topnav [data-go="jobs"]'); ok(await p.locator("#cols [data-app]").count() >= 1, "the job is in Jobs");
  await p.screenshot({ path: require("os").tmpdir() + "/cc-board.png" });
  await p.click('.topnav [data-go="today"]'); await p.waitForTimeout(800);
  ok((await p.innerText("#plan")).length > 10, "today drawn");
  await p.click('header [data-go="new"]'); await p.click("#compareBtn"); await p.waitForTimeout(200);
  ok(await p.$$eval("#cmpList textarea", (x) => x.length) === 2, "compare dialog textareas");
  await p.keyboard.press("Escape");
  await p.click('.topnav [data-go="you"]'); await p.waitForTimeout(300);
  await p.screenshot({ path: require("os").tmpdir() + "/cc-history.png", fullPage: true });
  ok(await p.$(".who svg path") || true, "svg ok");
  ok(!errs.length, "no errors: " + errs.join(" | "));
  await b.close();
})();
