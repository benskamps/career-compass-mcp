const { chromium, devices } = require("playwright");
(async () => { const b = await chromium.launch();
for (const [n, ua] of [["android-chrome", devices["Pixel 7"].userAgent], ["android-app-wv", devices["Pixel 7"].userAgent.replace(")", "; wv)")], ["iphone-safari", devices["iPhone 14"].userAgent], ["iphone-app", devices["iPhone 14"].userAgent.replace(/ Safari\/[\d.]+/, "")]]) {
  const c = await b.newContext({ ...devices["Pixel 7"], userAgent: ua }); const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => { window.claude = { use: async () => null }; });
  await p.goto("file://" + (process.argv[2] || "/tmp/cch/index.html")); await p.waitForTimeout(1500);
  console.log(n, "|", await p.textContent("#shop h2"), "|", (await p.textContent("#shop p")).slice(0, 90), errs);
  await c.close(); }
await b.close(); })();
