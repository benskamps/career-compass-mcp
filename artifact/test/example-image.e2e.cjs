// Example fit check without a Claude call, and image attachments on Try again / when images are unavailable.
// Run from a folder with Playwright: node example-image.e2e.cjs [path to dist/index.html]
const { chromium } = require("playwright");
const file = process.argv[2] || "/home/user/career-compass-mcp/artifact/dist/index.html";
(async () => {
  const b = await chromium.launch(); let bad = 0; const errs = [];
  const check = (ok, w) => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", w); };
  for (const imgs of [true, false]) {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: "reduce" });
    p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/integrity/.test(m.text()) && errs.push(m.text()));
    await p.addInitScript((imgs) => {
      window.__calls = []; window.__fail = 0;
      const sample = async (msgs, opts) => { window.__calls.push({ last: msgs[msgs.length - 1].content.slice(-200), images: (opts.images || []).length });
        if (window.__fail) { window.__fail--; throw { code: "overloaded", message: "busy" }; }
        opts.onText?.({ text: "Read it." }); return { text: "Read it." }; };
      sample.limits = async () => ({ maxPromptBytes: 262144, images: imgs ? { maxCount: 5 } : null, tools: { maxCount: 16 } });
      const mem = {}; const doc = (path) => ({ get: async () => ({ exists: path in mem, data: () => mem[path] }), set: async (v) => { mem[path] = JSON.parse(JSON.stringify(v)); }, delete: async () => { delete mem[path]; } });
      window.claude = { use: async (n) => ({ sample, db: { collection: (c) => ({ doc: (k) => doc(c + "/" + k) }) }, user: { id: async () => "u1" } })[n] ?? null };
    }, imgs);
    await p.goto("file://" + file); await p.waitForTimeout(1200);
    if (imgs) {
      check(await p.isHidden("#fitExample"), "example hidden at start");
      await p.click("#sampleBtn"); await p.waitForTimeout(200);
      const t = await p.innerText("#fitExample");
      check(/Alex Rivera/.test(t) && /Top two gaps/.test(t), "example shows the built-in sample");
      check((await p.getAttribute("#sampleBtn", "aria-expanded")) === "true", "aria-expanded true");
      check((await p.evaluate(() => window.__calls.length)) === 0, "no Claude call for the example");
      await p.click("#sampleLiveBtn"); await p.waitForTimeout(800);
      const c = await p.evaluate(() => window.__calls);
      check(c.length === 1 && /sample/i.test(c[0].last), "live sample button asks Claude");
      await p.click("text=New conversation").catch(() => {}); await p.waitForTimeout(300);
    }
    // attach an image in the composer path: use the start screen posting attach
    await p.evaluate(() => { window.__fail = 1; });
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await p.fill("#resumeText", "Sam Doe (fictional). Analyst, 2020-2025, SQL dashboards.");
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-attach="posting"]')]);
    await fc.setFiles({ name: "posting.png", mimeType: "image/png", buffer: png }); await p.waitForTimeout(500);
    await p.click("#checkFit"); await p.waitForTimeout(1000);
    let c = await p.evaluate(() => window.__calls);
    const txt = await p.innerText("#thread");
    if (imgs) {
      check(c.length >= 1 && c[c.length - 1].images === 1, "first try sends the image");
      const retry = await p.$("[data-retry]"); check(!!retry, "Try again shown after failure");
      if (retry) { await retry.click(); await p.waitForTimeout(1000); }
      c = await p.evaluate(() => window.__calls);
      check(c[c.length - 1].images === 1, "Try again resends the image (" + c[c.length - 1].images + ")");
    } else {
      check(c.length === 0, "no blind call when images can't be sent (calls " + c.length + ")");
      check(/can't take images/.test(txt), "says images can't be sent");
    }
    await p.close();
  }
  check(!errs.length, "no console errors " + JSON.stringify(errs));
  await b.close(); process.exit(bad ? 1 : 0);
})();
