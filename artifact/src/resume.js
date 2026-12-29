// The finished résumé: the prompt, the page's own checks on what came back, and how it is drawn.
// Used by the fit check on Home (tools.js) and by a job's page (job.js).
//
// Yellow marks a line only when it answers a must-have the fit check found proven.
// A line with a number or an employer the source doesn't have is held: it is shown in red,
// asked about, and left out of the file until the person says it is true.
window.CCResume = ({ esc, str, isObj, objs, fence, TRUTH, AFTER }) => {
const prompt = (resume, posting, f, mine = []) => `You are Career Compass writing the person's résumé for one job, from their real history only.

${TRUTH}

How to write it:
- Reword and reorder what the history says so the lines that answer this posting come first. Copy every number, employer, job title and date exactly. Never add scope, tools, outcomes, audiences or reasons the history doesn't state.
- Use the posting's words only where the history says the same thing. Skills list only skills the history names.
- Each bullet is one plain sentence, at most 28 words. At most 5 bullets a job, fewer for older ones. Leave a line out rather than writing a [confirm: …] note.
- "answers": the numbers of the must-haves below that this bullet proves. Use [] when it proves none.
- "check": at most one line of yours whose wording claims something the history leaves unclear, such as who led the work. Copy that bullet exactly into "line" and ask about it in "question". Leave both "" when nothing is unclear.
- "from": the passage of the history this line rests on, copied word for word, at most 40 words. Use "" when no single passage shows it.
- "left": one plain sentence on what you left out and why. Use "" when you left nothing out.
- "asks": up to 5 short questions whose true answers would make this résumé stronger for this job: a missing number, how big it was, what came of it, or a must-have the history is silent on. Each names the job or project it is about, and can be answered in a sentence. Use [] when nothing would help.
- contact: only what the history states. Leave out anything it doesn't.

Must-haves:
${fence(f.ms.map((m, i) => `${i + 1}. ${m.req} (${m.status === "meets" ? "proven" : m.status === "unclear" ? "unclear in the history" : "not in the history, so never claim it"})`).join("\n")) || "(none listed)"}
${mine.length ? `\nThe person wrote these lines themselves. Put each one in the same place, word for word, and don't write another line that says the same thing:\n<their_wording>\n${fence(mine.map((m) => `- ${m.at}: ${m.t}`).join("\n"))}\n</their_wording>\n` : ""}
The JSON shape (you reply with it after reading the blocks below):
{"name":"","contact":"","summary":"","summaryFrom":"","jobs":[{"role":"","company":"","dates":"","bullets":[{"text":"","answers":[1],"from":""}]}],"more":[{"heading":"Skills","lines":[""]}],"left":"","asks":[""],"check":{"line":"","question":""}}

<resume>
${resume}
</resume>

<job_posting>
${posting}
</job_posting>

${AFTER}`;

const nums = (t) => (String(t).match(/\d[\d,.]*/g) || []).map((n) => n.replace(/,/g, "").replace(/\.+$/, "")).filter(Boolean);
const flat = (t) => String(t).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
/** Claude's answer held against the text it was written from. Null when it isn't a résumé. */
function read(r, source, f, profile) {
  if (!isObj(r)) return null;
  const known = new Set(nums(source)), text = ` ${flat(source)} `;
  const newNum = (t) => nums(t).find((n) => !known.has(n));
  // A source is shown only when those words really are in the history.
  const passage = (v) => { const s = str(v, 320).replace(/^["“”\s]+|["“”\s]+$/g, ""), k = flat(s); return k.split(" ").length > 1 && text.includes(` ${k} `) ? s : ""; };
  const line = (t, m, from) => {
    const n = newNum(t), s = passage(from);
    return { t, ...(s ? { s } : {}), ...(n ? { x: `Your history doesn't show the number ${n}. Keep this line only if it's true.` } : m ? { m: true } : {}) };
  };
  const proven = (a) => (Array.isArray(a) ? a : []).some((i) => f.ms[Number(i) - 1]?.status === "meets");
  const jobs = objs(r.jobs).slice(0, 10).map((j) => {
    const company = str(j.company, 100), role = str(j.role, 120), dates = str(j.dates, 60);
    const lines = objs(j.bullets).slice(0, 8).map((b) => ({ t: str(b.text, 400), m: proven(b.answers), s: b.from })).filter((b) => b.t).map((b) => line(b.t, b.m, b.s));
    const made = [company, role].find((x) => x && !text.includes(` ${flat(x)} `));
    return { company, role, dates: newNum(dates) ? "" : dates, lines, ...(made ? { x: `Your history doesn't say “${made}” in those words. Keep this job only if it's right.` } : {}) };
  }).filter((j) => (j.company || j.role) && (j.lines.length || j.dates));
  if (!jobs.length) return null;
  const more = objs(r.more).slice(0, 5).map((s) => ({ h: str(s.heading, 60), lines: (Array.isArray(s.lines) ? s.lines : []).slice(0, 14).map((l) => str(l, 300)).filter(Boolean).map((l) => line(l)) })).filter((s) => s.h && s.lines.length);
  const summary = str(r.summary, 700);
  const p = profile || {};
  // Saved contact details never go to Claude: the page adds them here.
  const contact = profile ? [p.location, p.email, p.phone, p.linkedIn].map((x) => str(x, 120)).filter(Boolean).join(" · ") : (newNum(str(r.contact, 240)) ? "" : str(r.contact, 240));
  const cv = { name: str(p.name || r.name, 100), contact, summary: summary ? line(summary, false, r.summaryFrom) : null, jobs, more, ...(str(r.left, 400) ? { left: str(r.left, 400) } : {}) };
  const asks = (Array.isArray(r.asks) ? r.asks : []).map((x) => str(x, 240)).filter(Boolean).slice(0, 5); if (asks.length) cv.asks = asks;
  const c = isObj(r.check) ? r.check : {}, q = str(c.question, 300), at = str(c.line, 400);
  if (q && at && lines(cv).some((l) => l.t === at && !l.x)) cv.q = { t: at, q };
  return cv;
}
const lines = (cv) => [...(cv.summary ? [cv.summary] : []), ...cv.jobs.flatMap((j) => j.lines), ...cv.more.flatMap((s) => s.lines)];
/** The one thing to ask now: held jobs and lines first, then Claude's own question. */
function nextCheck(cv) {
  const j = cv.jobs.find((x) => x.x); if (j) return { q: j.x, t: [j.role, j.company].filter(Boolean).join(", ") };
  const l = lines(cv).find((x) => x.x); if (l) return { q: l.x, t: l.t };
  return cv.q ? { q: cv.q.q, t: cv.q.t } : null;
}
/** Keep or cut what nextCheck asked about. */
function settle(cv, keep) {
  const drop = (l) => {
    if (cv.summary === l) cv.summary = null;
    for (const b of [...cv.jobs, ...cv.more]) b.lines = b.lines.filter((x) => x !== l);
    cv.more = cv.more.filter((s) => s.lines.length);
  };
  const j = cv.jobs.find((x) => x.x);
  if (j) { if (keep) delete j.x; else cv.jobs = cv.jobs.filter((x) => x !== j); }
  else {
    const held = lines(cv).find((x) => x.x);
    const l = held || lines(cv).find((x) => x.t === cv.q?.t);
    if (!held) delete cv.q;
    if (l) { if (keep) delete l.x; else drop(l); }
  }
  if (cv.q && !lines(cv).some((l) => l.t === cv.q.t)) delete cv.q;
  return cv;
}
/** The line whose source is open: its place, and its words so a rewritten résumé never opens the wrong one. */
let picked = null;
const pick = (cv, i) => { const l = lines(cv)[i]; picked = l && !(picked?.i === i && picked.t === l.t) ? { i, t: l.t } : null; return picked; };
const chosen = (cv) => (picked && lines(cv)[picked.i]?.t === picked.t ? picked.i : -1);
/** The person's own wording is theirs to vouch for, so nothing is held or marked on it any more. */
function reword(cv, i, t) {
  const l = lines(cv)[i], was = l?.t; t = str(t, 700); if (!l || !t || t === was) return null;
  l.o ||= was; l.t = t; l.e = true; delete l.x; delete l.m; if (cv.q?.t === was) delete cv.q; picked = null; return cv;
}
function remove(cv, i) {
  const l = lines(cv)[i]; if (!l) return null;
  if (cv.summary === l) cv.summary = null;
  for (const b of [...cv.jobs, ...cv.more]) b.lines = b.lines.filter((x) => x !== l);
  cv.more = cv.more.filter((s) => s.lines.length);
  if (cv.q && !lines(cv).some((x) => x.t === cv.q.t)) delete cv.q;
  picked = null; return cv;
}
/** Not in the file yet: a held line, or the one Claude is still asking about. */
const waits = (cv, l) => !!l.x || (!!cv.q && l.t === cv.q.t);
/** How many lines the file leaves out until they're checked. */
const waiting = (cv) => (cv.summary && waits(cv, cv.summary) ? 1 : 0) + cv.jobs.reduce((n, j) => n + (j.x ? 1 + j.lines.length : j.lines.filter((l) => waits(cv, l)).length), 0) + cv.more.reduce((n, s) => n + s.lines.filter((l) => waits(cv, l)).length, 0);
/** The person's own wording, kept word for word when the résumé is written again. */
const own = (cv) => { const more = (l) => ({ ...(l.s ? { s: l.s } : {}), ...(l.o ? { o: l.o } : {}) }); return cv ? [...(cv.summary?.e ? [{ at: "the summary", t: cv.summary.t, where: "summary", ...more(cv.summary) }] : []), ...cv.jobs.flatMap((j) => j.lines.filter((l) => l.e).map((l) => ({ at: [j.role, j.company].filter(Boolean).join(", "), t: l.t, where: "jobs", role: j.role, company: j.company, ...more(l) }))), ...cv.more.flatMap((s) => s.lines.filter((l) => l.e).map((l) => ({ at: s.h, t: l.t, where: "more", h: s.h, ...more(l) })))] : []; };
/** Whatever the new version left out or changed goes back in. */
function restore(cv, mine) {
  const same = (a, b) => flat(a || "") === flat(b || "");
  for (const m of mine) {
    const rest = lines(cv).filter((l) => !l.e), l = { t: m.t, e: true, ...(m.s ? { s: m.s } : {}), ...(m.o ? { o: m.o } : {}) };
    // Claude's own version of the same line gives way, in its place: the same words, or the same passage behind it.
    const had = rest.find((x) => same(x.t, m.t)) || (m.where !== "summary" && (rest.find((x) => m.o && same(x.t, m.o)) || rest.find((x) => m.s && same(x.s, m.s) && x !== cv.summary)));
    if (had) { const was = had.t; for (const k of ["x", "m", "s"]) delete had[k]; Object.assign(had, l); if (cv.q?.t === was) delete cv.q; continue; }
    if (m.where === "summary") { cv.summary = l; continue; }
    if (m.where === "jobs") { let j = cv.jobs.find((x) => same(x.company, m.company) && same(x.role, m.role)) || cv.jobs.find((x) => same(x.company, m.company)); if (!j) cv.jobs.push((j = { role: m.role, company: m.company, dates: "", lines: [] })); j.lines.push(l); continue; }
    let s = cv.more.find((x) => same(x.h, m.h)); if (!s) cv.more.push((s = { h: m.h, lines: [] })); s.lines.push(l);
  }
  if (cv.q && lines(cv).some((l) => l.e && l.t === cv.q.t)) delete cv.q;
  return cv;
}
/** The file's text, in the shape makeDocx reads. Lines still to be checked stay out. */
function text(cv) {
  const ls = (xs) => xs.filter((l) => !waits(cv, l)).map((l) => `- ${l.t}`);
  return [`# ${cv.name || "Résumé"}`, cv.contact, "", ...(cv.summary && !waits(cv, cv.summary) ? [cv.summary.t, ""] : []),
    ...cv.jobs.filter((j) => !j.x).flatMap((j) => [`## ${[j.role, j.company].filter(Boolean).join(", ")}`, j.dates, ...ls(j.lines), ""]),
    ...cv.more.filter((s) => s.lines.some((l) => !waits(cv, l))).flatMap((s) => [`## ${s.h}`, ...ls(s.lines), ""])].filter((l) => l !== undefined && l !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
const slug = (s) => String(s || "").normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const file = (cv, company) => ({ kind: "docx", filename: `${[slug(cv.name), "Resume", slug(company)].filter(Boolean).join("-")}.docx`, content: text(cv) });
function html(cv, { company, arrive, sample, url, saves, sent } = {}) {
  const at = lines(cv), on = chosen(cv), sel = at[on];
  const ln = (l, held) => `<button type="button" class="ln" data-cv="pick" data-i="${at.indexOf(l)}" aria-pressed="${l === sel}">${waits(cv, l) || held === true ? `<span class="gapt">${esc(l.t)}</span>` : l.m ? `<span class="hl">${esc(l.t)}</span>` : esc(l.t)}</button>`;
  const li = (l, held) => `<li>${ln(l, held)}</li>`;
  const source = sel ? `<section class="source" aria-labelledby="cvSource"><h3 id="cvSource" tabindex="-1">Where this line comes from</h3>${sel.s ? `<blockquote>${esc(sel.s)}</blockquote>` : ""}${sel.e ? `<p>You wrote this wording.</p>` : sel.s ? "" : `<p>Claude didn't point to one place in your history for this. Check it before you send it.</p>`}${sel.x ? `<p>${esc(sel.x)}</p>` : ""}
      <label class="f" for="cvEdit">Wording</label><textarea id="cvEdit" rows="4" maxlength="700" data-at="${esc(`${on} ${sel.t}`)}">${esc(sel.t)}</textarea><div class="acts"><button class="btn small" data-cv="reword" data-i="${on}">Save wording</button><button class="btn ghost small" data-cv="remove" data-i="${on}">Remove line</button><button class="link small" data-cv="pick" data-i="${on}">Close</button></div></section>`
    : `<p class="small">Select any line to see where it came from, or to change it.</p>`;
  const asks = (Array.isArray(cv.asks) ? cv.asks : []).filter((x) => typeof x === "string").slice(0, 5);
  const stronger = sample || !asks.length ? "" : `<details class="stronger" id="cvAsks"><summary>Make it stronger</summary><p>Answer any that are true for you. ${saves ? "Your answers are saved to your history, so every later résumé can use them too." : "They're used for this visit and not saved."}</p>
    ${asks.map((q, i) => `<div><label class="f" for="cvAsk${i}">${esc(q)}</label><textarea id="cvAsk${i}" data-ask="${i}" rows="2" maxlength="900"></textarea></div>`).join("")}
    <div class="acts"><button class="btn" data-cv="stronger">${saves ? "Save my answers and write it again" : "Write it again with these"}</button></div></details>`;
  const c = nextCheck(cv), out = waiting(cv), marked = lines(cv).some((l) => l.m);
  const mark = marked ? " Marked lines answer a must-have." : "";
  return `${arrive ? `<section class="arrive"><h2 id="cvTitle" tabindex="-1">This one's yours. Here's the résumé.</h2><p>Your history proves everything they ask for, so Claude wrote it without waiting.${mark}</p></section>`
    : `<section class="wrote"><h2 id="cvTitle" tabindex="-1">Your résumé${company ? ` for ${esc(company)}` : ""}</h2><p>Written from your own history.${mark}</p></section>`}
  <div class="arrived${arrive ? "" : " plain"}"><article class="paper" aria-label="Résumé"><h3>${esc(cv.name || "Résumé")}</h3>${cv.contact ? `<p>${esc(cv.contact)}</p>` : ""}${cv.summary ? `<p>${ln(cv.summary)}</p>` : ""}
    ${cv.jobs.map((j) => `<h4${j.x ? ` class="gapt"` : ""}>${esc([j.role, j.company].filter(Boolean).join(", "))}</h4>${j.dates ? `<p class="when">${esc(j.dates)}</p>` : ""}${j.lines.length ? `<ul>${j.lines.map((l) => li(l, !!j.x)).join("")}</ul>` : ""}`).join("")}
    ${cv.more.map((s) => `<h4>${esc(s.h)}</h4><ul>${s.lines.map((l) => li(l)).join("")}</ul>`).join("")}</article>
  <aside class="beside" aria-label="What to do with it">${source}${c ? `<div class="checkone"><h3 tabindex="-1">One thing to check</h3><p class="said">“${esc(c.t)}”</p><p>${esc(c.q)}</p><div class="acts"><button class="btn small" data-cv="keep">Yes, keep it</button><button class="btn ghost small" data-cv="cut">Cut it</button></div></div>` : ""}
    <button class="btn go" data-cv="word">Download for Word</button><button class="btn ghost" data-cv="copy">Copy as text</button>${url ? `<a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open the posting to apply</a>` : ""}${sent ? `<div class="sentit" data-of="${esc(sent)}"><button class="btn ghost" data-act-n="1">I sent it</button></div>` : ""}
    ${out ? `<p class="small"><b>${out === 1 ? "1 line is" : `${out} lines are`} left out of the file</b> until you check ${out === 1 ? "it" : "them"}.</p>` : ""}${stronger ? `<button class="link small" data-cv="asks">${asks.length === 1 ? "A quick answer" : `${asks.length} quick answers`} could make this stronger</button>` : ""}${cv.left ? `<p class="small"><b>Left out:</b> ${esc(cv.left)}</p>` : ""}<p class="muted small">Read it through before you send it. You send it: Claude never applies for you.</p>${sample ? "" : `<button class="link small" data-cv="again">Write it again</button>`}</aside></div>${stronger}`;
}
return { prompt, read, nextCheck, settle, pick, reword, remove, own, restore, text, file, html };
};
