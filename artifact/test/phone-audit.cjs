// Phone audit: tap targets, overflow, font sizes on each view at 360px with an Android UA.
const { chromium, devices } = require("playwright");
const file = process.argv[2] || "/tmp/cch/index.html";
(async () => {
  const b = await chromium.launch();
  for (const [name, dev, nosample] of [["galaxy360", { ...devices["Galaxy S9+"], viewport: { width: 360, height: 740 } }, false], ["pixel7", devices["Pixel 7"], false], ["pixel7-nosample", devices["Pixel 7"], true]]) {
    const ctx = await b.newContext({ ...dev, reducedMotion: "reduce" });
    const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript(({ nosample }) => {
      const mem = {};
      const doc = (path) => ({ get: async () => ({ exists: path in mem, data: () => mem[path], metadata: { fromCache: false } }), set: async (v) => { mem[path] = v; }, delete: async () => { delete mem[path]; }, onSnapshot: (fn) => { setTimeout(() => fn({ exists: path in mem, data: () => mem[path], metadata: { fromCache: false } }), 50); return () => {}; } });
      const sample = async (msgs, opts) => { const t = "**Stretch (7/10).** Good match.\n\n| Requirement | Status | Evidence |\n|---|---|---|\n| 5+ years operations | Meets | Operations Manager, Lakeshore Logistics, 2019-2025 |\n| Vendor budgets $5M+ | Meets | \"Managed a $6.2M annual vendor budget across 11 carriers\" |\n\nTop gaps: tenure wording."; opts.onText?.({ text: t }); return { text: t }; };
      sample.limits = async () => ({ tools: { maxCount: 16 }, images: true });
      window.claude = { use: async (n) => ({ sample: nosample ? null : sample, db: { collection: (c) => ({ doc: (k) => doc(c + "/" + k), get: async () => ({ docs: [] }) }), doc }, user: { id: async () => "u1" } })[n] ?? null };
    }, { nosample });
    await p.goto("file://" + file); await p.waitForTimeout(1500);
    const audit = async (view) => p.evaluate((view) => {
      const out = { view, overflow: document.documentElement.scrollWidth - innerWidth, small: [], tinyText: 0 };
      for (const el of document.querySelectorAll("button, a, input, select, textarea, [role=tab], summary, label")) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const cs = getComputedStyle(el); if (cs.visibility === "hidden" || el.closest("[hidden]")) continue;
        if (r.height < 40 || r.width < 40) out.small.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} "${(el.textContent || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      for (const el of document.querySelectorAll("p, li, td, span, label, button, small, .small")) { const fs = parseFloat(getComputedStyle(el).fontSize); const r = el.getBoundingClientRect(); if (r.width && fs < 13 && el.textContent.trim()) out.tinyText++; }
      return out;
    }, view);
    const res = [];
    res.push(await audit("start")); await p.screenshot({ path: `/tmp/s/ph-${name}-start.png` });
    if (!nosample) {
      await p.click(".doors a >> nth=0"); await p.waitForTimeout(200); res.push(await audit("add a job"));
      await p.fill("#resumeText", "Jordan Lee. Operations Manager.");
      await p.fill("#postingText", "Carrier Operations Lead. 5+ years.");
      await p.click("text=Check my fit").catch(() => {}); await p.waitForTimeout(1500);
      res.push(await audit("reply")); await p.screenshot({ path: `/tmp/s/ph-${name}-reply.png` });
      for (const v of ["today", "jobs", "you"]) { await p.click(`.bottombar [data-go="${v}"]`).catch(() => {}); await p.waitForTimeout(400); res.push(await audit(v)); await p.screenshot({ path: `/tmp/s/ph-${name}-${v}.png`, fullPage: v === "you" }); }
    }
    for (const r of res) console.log(name, r.view, "overflow:", r.overflow, "tiny text:", r.tinyText, "\n   small targets:", r.small.slice(0, 40).join(" | "));
    if (errs.length) console.log(name, "ERRORS", errs);
    await ctx.close();
  }
  await b.close();
})();
