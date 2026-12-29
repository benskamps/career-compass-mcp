// Charted: the chart on Today. Pure: jobs in, an HTML string out. No Claude call, no saved data.
// Distance is the number of must-haves the person's history doesn't prove yet. Nothing else moves a job.
// jobs, most important first: { id, name, note, short: 0, 1, 2, 3 (three or more) or null (never checked, drawn hollow on the last ring), ready: résumé waiting, href }
// opts: { lead: id the course line points to, sample: true for the made-up chart on the first visit }
(function (root) {
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const RING = ["All proven", "1 short", "2 short", "3+ short", "Not checked"];
// Three drawings of the same chart. The stylesheet shows the one that fits the space.
// you: where the compass sits. r: the rings, the last for jobs never checked. to: the sweep in degrees, clockwise from up. land: kept clear of names, it holds the count of unchecked jobs.
const SHAPES = {
  wide: { w: 1100, h: 560, you: [548, 462], r: [150, 230, 310, 376, 434], rose: 54, from: 14, to: 97, names: 8, label: 200, land: [[806, 10, 290, 122], [900, 130, 196, 76]], panel: [0, 0, 440, 560],
    coast: "M812 -10C826 40 800 66 846 98C884 124 872 152 930 158C992 164 1010 196 1048 190C1078 186 1086 214 1120 210V-10Z" },
  mid: { w: 620, h: 470, you: [92, 384], r: [128, 190, 248, 302, 352], rose: 46, from: 12, to: 98, names: 6, label: 180, land: [[368, 10, 250, 92], [470, 100, 150, 64]],
    coast: "M372 -10C384 34 366 58 402 82C436 104 430 128 482 128C530 128 548 158 584 150C606 146 616 168 640 164V-10Z" },
  small: { w: 330, h: 350, you: [50, 282], r: [98, 150, 194, 230, 258], rose: 32, from: 4, to: 97, names: 4, label: 134, land: [[206, 10, 122, 50], [256, 60, 74, 22]],
    coast: "M206 -10C212 14 204 28 224 42C244 56 248 66 274 66C300 66 310 84 340 80V-10Z" },
};
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const at = (S, r, deg) => { const a = deg * Math.PI / 180; return [S.you[0] + Math.sin(a) * r, S.you[1] - Math.cos(a) * r]; };
const hits = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const n1 = (x) => x.toFixed(1);

function rose(cx, cy, r, turn) {
  let t = "";
  for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, k = i % 4 ? .92 : .84; t += `M${n1(cx + Math.sin(a) * r * k)} ${n1(cy - Math.cos(a) * r * k)}L${n1(cx + Math.sin(a) * r)} ${n1(cy - Math.cos(a) * r)}`; }
  const u = r * .74, s = r * .15;
  return `<g class="rose"><circle cx="${cx}" cy="${cy}" r="${r}"/><path d="${t}"/><g transform="rotate(${n1(turn)} ${cx} ${cy})"><path class="tail" d="M${cx} ${n1(cy + u)}L${n1(cx + s)} ${cy}H${n1(cx - s)}Z"/><path class="point" d="M${cx} ${n1(cy - u)}L${n1(cx + s)} ${cy}H${n1(cx - s)}Z"/></g></g>`;
}

/** Finds a free spot on a job's ring. Null when its name wouldn't fit, and then it is drawn as a plain dot. */
function place(S, job, taken, salt, lead) {
  const wide = Math.min(S.label, Math.max(job.name.length * 9, job.note.length * 7.6)) + 24, span = S.to - S.from, start = (hash(job.id) + salt * 7) % span;
  // The headline's name goes outside its mark when it can, so the course line doesn't run through it.
  for (const sides of lead ? [[false], [true]] : [[false, true]]) for (let k = 0; k < span; k += 2) {
    const deg = S.from + (start + k) % span, [x, y] = at(S, S.r[job.short], deg);
    for (const left of sides) {
      const box = [left ? x - wide : x - 14, y - 22, wide + 14, 48];
      if (box[0] < 12 || box[1] < 12 || box[0] + box[2] > S.w - 12 || box[1] + box[3] > S.h - 12 || taken.some((t) => hits(box, t))) continue;
      taken.push(box); return { x, y, deg, left };
    }
  }
  return null;
}
function dot(S, job, taken) {
  const span = S.to - S.from, start = hash(job.id + "·") % span;
  for (let k = 0; k < span; k++) {
    const deg = S.from + (start + k * 7) % span, [x, y] = at(S, S.r[job.short] + (hash(job.id) % 5 - 2) * 5, deg), box = [x - 7, y - 7, 14, 14];
    if (x > S.w - 16 || y > S.h - 16 || y < 16 || taken.some((t) => hits(box, t))) continue;
    taken.push(box); return `<circle cx="${n1(x)}" cy="${n1(y)}" r="4.5"/>`;
  }
  return "";
}

function sheet(key, jobs, opts) {
  const S = SHAPES[key], [cx, cy] = S.you, all = jobs.map((j) => ({ ...j, short: j.short ?? 4 })), fog = all.filter((j) => j.short === 4).length, R = fog ? S.r : S.r.slice(0, 4);
  const kept = [[cx - S.rose - 6, cy - S.rose - 6, S.rose * 2 + 12, S.rose * 2 + 34], ...S.land, ...(S.panel ? [S.panel] : []), ...R.map((r) => [cx - 46, cy - r - 13, 92, 26])];
  const first = all.filter((j) => j.id === opts.lead), others = all.filter((j) => j.id !== opts.lead), order = [...first, ...others.filter((j) => j.ready), ...others.filter((j) => !j.ready)], room = Math.min(S.names, all.length);
  // A few arrangements are tried and the one that names the most jobs is kept. The same jobs always give the same chart.
  let best = null;
  for (let salt = 0; salt < 24 && !(best?.named.length === room); salt++) {
    const taken = [...kept], named = [], rest = []; let line = "";
    for (const j of order) {
      const p = named.length < S.names && place(S, j, taken, salt, j.id === opts.lead);
      if (!p) { rest.push(j); continue; }
      named.push({ ...j, ...p });
      if (j.id !== opts.lead) continue;
      // The course line, and its own space, so no name or dot sits on it.
      const [sx, sy] = at(S, S.rose + 6, p.deg), d = Math.hypot(p.x - sx, p.y - sy), bend = Math.min(26, d / 6), a = p.deg * Math.PI / 180, mx = (sx + p.x) / 2 - Math.cos(a) * bend, my = (sy + p.y) / 2 - Math.sin(a) * bend;
      line = `<path class="course" d="M${n1(sx)} ${n1(sy)}Q${n1(mx)} ${n1(my)} ${n1(p.x)} ${n1(p.y)}"/>`;
      for (let t = 0; t < 1; t += 10 / d) { const u = 1 - t; taken.push([u * u * sx + 2 * u * t * mx + t * t * p.x - 5, u * u * sy + 2 * u * t * my + t * t * p.y - 5, 10, 10]); }
    }
    if (!best || named.length > best.named.length) best = { taken, named, rest, line };
  }
  const { taken, named, rest, line } = best, dots = rest.filter((j) => j.short < 4).map((j) => dot(S, j, taken)).join(""), lead = named.find((j) => j.id === opts.lead);
  const tag = opts.sample ? "span" : "a"; // made-up jobs have no page to open
  const count = (i) => all.filter((j) => j.short === i).length, more = rest.length > 0;
  return `<div class="sheetmap ${key}"><svg viewBox="0 0 ${S.w} ${S.h}" aria-hidden="true"><rect class="water" width="${S.w}" height="${S.h}"/><path class="shoal" d="${S.coast}"/>
<g class="rings">${R.map((r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join("")}</g><path class="land" d="${S.coast}"/>${line}<g class="dots">${dots}</g>${rose(cx, cy, S.rose, lead ? lead.deg : 0)}
<g class="ringname">${R.map((r, i) => `<text x="${cx}" y="${cy - r + 5}">${RING[i]}${more && i < 4 && count(i) ? ` (${count(i)})` : ""}</text>`).join("")}<text class="you" x="${cx}" y="${cy + S.rose + 21}">${opts.sample ? "Alex" : "You"}</text></g>
<rect class="scale" x="5" y="5" width="${S.w - 10}" height="${S.h - 10}"/></svg>
${named.map((j) => `<${tag} class="port${j.left ? " left" : ""}${j.ready ? " ready" : ""}${j.short === 4 ? " unchecked" : ""}${j.id === opts.lead ? " lead-port" : ""}" style="left:${n1(j.x / S.w * 100)}%;top:${n1(j.y / S.h * 100)}%"${opts.sample ? "" : ` href="${esc(j.href)}" data-go="${esc(j.href.replace(/^#/, ""))}"`}><i></i><b>${esc(j.name)}</b><span>${esc(j.note)}</span><span class="sr">, ${j.short === 4 ? "not checked yet" : j.short ? `${j.short === 3 ? "three or more" : j.short} must-have${j.short === 1 ? "" : "s"} short` : "every must-have proven"}</span></${tag}>`).join("")}
${fog ? `<a class="fog" href="#jobs" data-go="jobs"><b>${fog} not checked</b><span>Check one to place it</span></a>` : ""}</div>`;
}
/** The whole chart: three drawings, one shown. The list under Jobs holds every job, so the plain dots need no names. */
function draw(jobs, opts = {}) {
  return `<div class="chart" role="group" aria-label="${opts.sample ? "Sample chart" : "Your jobs"}, closest first where your history proves the most">${Object.keys(SHAPES).map((k) => sheet(k, jobs, opts)).join("")}</div>`;
}
const api = { draw, SHAPES };
if (typeof module !== "undefined" && module.exports) module.exports = api; else (root.CCPictures ||= {}).charted = api;
})(typeof window !== "undefined" ? window : globalThis);
