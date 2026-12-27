const path = require("path");
const { chromium } = require("playwright");
const DIST = path.join(__dirname, "..", "dist");
const url = (n) => "file://" + path.join(DIST, n, "index.html");
const errs = [];
const fail = (m) => errs.push(m);
async function open(b, name, mockSrc, o = {}) {
  const ctx = await b.newContext({ viewport: { width: o.w || 1280, height: 900 }, colorScheme: o.theme || "light" });
  ctx.setDefaultTimeout(8000);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await ctx.newPage();
  p.on("pageerror", (e) => fail(`${name}: pageerror ${e.message}`));
  await p.addInitScript(mockSrc);
  await p.goto(url(name));
  await p.waitForTimeout(250);
  return p;
}
async function run(main) {
  const b = await chromium.launch();
  const guard = setTimeout(() => { console.log("TIMEOUT\n" + errs.join("\n")); process.exit(1); }, 180000);
  try { await main(b); } catch (e) { fail("threw: " + e.message); }
  clearTimeout(guard); await b.close();
  console.log(errs.length ? "FAIL\n" + errs.join("\n") : "ALL OK");
  process.exit(errs.length ? 1 : 0);
}
module.exports = { open, run, fail, errs };
