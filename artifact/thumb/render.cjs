// Renders the gallery thumbnails: node artifact/thumb/render.cjs
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const b = await chromium.launch();
  for (const [name, dark] of [["thumb.png", false], ["thumb-dark.png", true]]) {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await p.goto("file://" + path.join(__dirname, "thumb.html"));
    if (dark) await p.evaluate(() => document.documentElement.classList.add("dark"));
    await p.waitForTimeout(800);
    await p.screenshot({ path: path.join(__dirname, name) });
    await p.close();
  }
  await b.close();
})();
