// Runs any browser test in one theme: LOOK=briefing node -r ./artifact/test/look.cjs artifact/test/shell.e2e.cjs "$PWD/artifact/dist/index.html"
// It only sets the browser's remembered pick, once per tab, so a test may still change or clear it.
const { chromium } = require("playwright"), launch = chromium.launch.bind(chromium), look = process.env.LOOK;
if (look) chromium.launch = async (o) => {
  const b = await launch(o), make = b.newContext.bind(b);
  b.newContext = async (x) => { const c = await make(x); await c.addInitScript((k) => { try { if (!sessionStorage.getItem("t")) { sessionStorage.setItem("t", 1); localStorage.setItem("cc-look", k); } } catch { /* about:blank */ } }, look); return c; };
  return b;
};
