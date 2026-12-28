// The proof signs for two looks, "briefing" (tree rings) and "marked" (highlighted lines). Pure: jobs in, HTML strings out. No Claude call, nothing saved.
// One sign per job, drawn from its saved must-haves in the posting's order. Solid is proven, dashed is not proven yet. Nothing else changes a sign.
// job: { id, name, note, href, ready, asking: it has a quick question, asks: [{ t: the must-have, s: "meets" | "missing" | "unclear" }] or null (never checked) }
// Same calls as chart.js, so Today is drawn the same way in every look: draw(jobs, { lead, sample, head: false when no job is the headline }), after(jobs), mark(asks).
(function (root) {
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n1 = (x) => x.toFixed(1), proven = (a) => a.filter((x) => x.s === "meets").length;
const link = (j) => `<a href="${esc(j.href)}">${esc(j.name)}</a>`;
const join = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const some = (js, n = 3) => (js.length > n + 1 ? join([...js.slice(0, n).map(link), `${js.length - n} more`]) : join(js.map(link)));
const SAMPLE = ["Multi-site operations", "Vendor management", "Process improvement", "Payer contracts"];

/** Four paths at most look the same at any size: a wobbling ring for each must-have, the posting's first one at the heart. */
function rings(asks, size, w) {
  const list = asks?.length ? asks : [{ s: "none" }, { s: "none" }, { s: "none" }], c = size / 2, r0 = size * (list.length > 6 ? .07 : .1), step = (c - w - size * .03 - r0) / Math.max(1, list.length - 1);
  return list.map((a, i) => {
    const r = list.length === 1 ? c * .6 : r0 + i * step, pts = [];
    for (let k = 0; k < 60; k++) { const t = k * Math.PI / 30, q = r * (1 + .035 * Math.sin(3 * t + .6 + i * .12) + .02 * Math.sin(5 * t + 1.1)) * .97; pts.push(`${n1(c + Math.cos(t) * q)} ${n1(c + Math.sin(t) * q)}`); }
    return `<path class="${a.s}" d="M${pts.join("L")}Z"/>`;
  }).join("");
}
function lines(asks) {
  const list = (asks?.length ? asks : [{ s: "none" }, { s: "none" }, { s: "none" }]).slice(0, 6), h = 44 / list.length;
  return list.map((a, i) => `<rect class="${a.s}" x="2" y="${n1(2 + i * h)}" width="${[40, 34, 40, 28, 38, 32][i]}" height="${n1(Math.min(9, h - 3))}" rx="1"/>`).join("");
}
const said = (a) => (a?.length ? `${proven(a)} of ${a.length} proven` : "Not checked");

function make(kind) {
  const ring = kind === "briefing";
  /** The small sign beside a job's name. The words next to it say the same thing. */
  const mark = (asks) => `<svg class="sign" viewBox="0 0 48 48" aria-hidden="true">${ring ? rings(asks, 48, 3) : lines(asks)}</svg>`;
  /** What else is going on, said once in plain sentences, from the same plan as the headline. */
  function rest(jobs, lead) {
    const others = jobs.filter((j) => j.id !== lead?.id), ask = others.filter((j) => j.asking), quiet = others.filter((j) => !j.asking), out = [];
    if (ask.length) out.push(`${some(ask)} ${ask.length === 1 ? "has" : "each have"} a quick question for you.`);
    if (quiet.length) out.push(quiet.length > 3 ? `The other ${quiet.length} can wait.` : `${some(quiet)} can wait.`);
    return out.length ? `<p class="rest">${out.join(" ")}</p>` : "";
  }
  function draw(jobs, opts = {}) {
    const all = jobs.map((j) => (j.asks || j.short == null ? j : { ...j, asks: SAMPLE.map((t, i) => ({ t, s: i < 4 - j.short ? "meets" : "missing" })) }));
    const j = opts.sample ? all.find((x) => x.asks?.some((a) => a.s !== "meets")) : all.find((x) => x.id === opts.lead) || all[0];
    if (!j) return "";
    const a = j.asks || [], open = a.filter((x) => x.s !== "meets");
    const cap = !a.length ? `<b>${esc(j.name)}</b> hasn't been checked yet. Check your fit and this fills in.`
      : ring ? `<b>${esc(j.name)}</b> asks for ${a.length} ${a.length === 1 ? "thing" : "things"}. ${proven(a) ? `<span class="yes">Each solid ring is one your history proves.</span>` : ""} ${open.length ? `<span class="no">Still open: ${esc(open.slice(0, 2).map((x) => x.t).join(", "))}${open.length > 2 ? `, and ${open.length - 2} more` : ""}.</span>` : ""}`
      : `Marked lines are proven by your history.${open.length ? " Dashed ones aren't yet." : ""}`;
    const pic = ring ? `<svg class="grain" viewBox="0 0 400 400" role="img" aria-label="${esc(`${j.name}: ${said(a)}`)}">${rings(a, 400, 12)}</svg>`
      : `<div class="posting"><p>What ${esc(j.name)} asks for</p><ul>${(a.length ? a.slice(0, 5) : [null, null, null]).map((x) => (x ? `<li><span class="${x.s === "meets" ? "hl" : "gapt"}">${esc(x.t)}</span></li>` : `<li class="blank"></li>`)).join("")}</ul>${a.length > 5 ? `<p>and ${a.length - 5} more</p>` : ""}</div>`;
    return `${opts.sample ? "" : rest(all, opts.head === false ? null : j)}<figure class="signfig">${pic}<figcaption>${cap}</figcaption></figure>`;
  }
  /** Every open job at a glance, the most proven first, each with its name. */
  function after(jobs) {
    if (jobs.length < 2) return "";
    const share = (j) => (j.asks?.length ? proven(j.asks) / j.asks.length : -1), list = [...jobs].sort((a, b) => share(b) - share(a)), shown = list.length > 7 ? list.slice(0, 6) : list;
    return `<section class="stand"><h2>Your open jobs, most proven first</h2><ul>${shown.map((j) => `<li><a href="${esc(j.href)}">${mark(j.asks)}<b>${esc(j.name)}</b><span>${said(j.asks)}</span></a></li>`).join("")}${list.length > shown.length ? `<li><a class="all" href="#jobs"><b>${list.length - shown.length} more</b><span>See them under Jobs</span></a></li>` : ""}</ul></section>`;
  }
  return { draw, after, mark };
}
if (typeof module !== "undefined" && module.exports) module.exports = { make };
else { root.CCSigns = make; if (root.CC_LOOK === "briefing" || root.CC_LOOK === "marked") root.CCChart = make(root.CC_LOOK); }
})(typeof window === "undefined" ? globalThis : window);
