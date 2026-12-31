// The steps on a job's page: Fit, Apply, Interview, Offer. They read the saved stage and what is
// kept with the job; they never change the stage. A draft (id "draft") works the same way and lives
// only in this tab until the person keeps it.
//
// What a job keeps (A.work): { posting, fit, cv, prep }. Runs happen only when the person presses a
// button, except the résumé for a strong fit with every must-have met, which is written at once.
window.CCJob = (A, T) => {
const { $, esc } = A;
const STEPS = [["fit", "Fit"], ["apply", "Apply"], ["interview", "Interview"], ["offer", "Offer"]];
const at = {};      // the step the person opened, per job, for this visit
const running = {}; // per job: { ctl, msg, what: "fit" | "cv" }
const failed = {};  // per job: [what happened, next step]
const drafts = {};  // per job: text typed in the boxes but not used yet
const needs = {}, extra = {}; // a rewrite waiting for the résumé to be pasted again, and the answers to add to it
const boxed = {}; // sent jobs whose person asked to write a résumé anyway
const prepping = {}, prepFailed = {}, prepAsks = {}, sheetOpen = {}; // the prep sheet, per job: being written, what went wrong, needs a résumé first, opened by the person
let resume = "";    // a résumé pasted in this visit: asked for once, never saved
let fresh = "";     // the job whose verdict just landed: its proof is marked once
let gen = 0;
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const app = A.app, work = (id) => A.work(id) || {};
const posting = (a) => a.postingText || work(a.id).posting || "";
const httpsUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");
function opensOn(a) {
  if (["screening", "interviewing"].includes(a.status)) return "interview";
  if (["offer", "negotiating", "accepted"].includes(a.status)) return "offer";
  if (a.status === "applied") return "apply";
  return a.status === "discovered" && work(a.id).cv ? "apply" : "fit";
}
const stepOf = (a) => at[a.id] || opensOn(a);
/** One short line per step, or "" when there's nothing yet. */
function labels(a) {
  const w = work(a.id), rounds = a.interviewRounds || [];
  const next = rounds.filter((r) => r.date && r.date >= today()).sort((x, y) => x.date.localeCompare(y.date))[0], past = rounds.at(-1);
  const v = w.fit ? T.readFit(w.fit).v : "", pay = Number(a.offer?.baseSalary);
  return {
    fit: { strong: "Strong", stretch: "A stretch", "long shot": "A long shot" }[v] || (w.first ? `First look: ${w.first.label.toLowerCase()}` : ""),
    apply: a.dateApplied && a.status !== "discovered" ? `Sent ${A.fmtDate(a.dateApplied)}` : a.status !== "discovered" ? "Sent" : w.cv ? (T.cvs.nextCheck(w.cv) ? "One line to check" : "Résumé ready") : "",
    interview: next ? A.fmtDate(next.date) : past ? (past.date ? `Met ${A.fmtDate(past.date)}` : `${rounds.length} logged`) : "",
    offer: a.status === "accepted" ? "Accepted" : pay > 0 ? pay.toLocaleString("en-US") + (a.offer.currency && a.offer.currency !== "USD" ? ` ${a.offer.currency}` : "") : a.offer?.expiresDate ? `By ${A.fmtDate(a.offer.expiresDate)}` : ["offer", "negotiating"].includes(a.status) ? "In hand" : "",
  };
}
/** What an empty step says: still ahead, or passed without anything saved here. */
function blank(a, k) {
  const now = STEPS.findIndex(([s]) => s === opensOn(a)), i = STEPS.findIndex(([s]) => s === k);
  return i >= now || a.status === "discovered" ? "Not yet" : k === "fit" ? "Not checked" : "None saved";
}
/** What the next-step rules need to know about a job. */
function facts(a) {
  const w = work(a.id), co = a.company.toLowerCase(), last = (a.interviewRounds || []).at(-1)?.date;
  return { first: w.first?.label || "", fit: w.fit ? T.readFit(w.fit).v : "", cv: w.cv ? (T.cvs.nextCheck(w.cv) ? "check" : "ready") : "", cvNew: !!w.cv && w.cv.at === today(), prep: !!w.prep, file: w.cv ? T.cvs.file(w.cv, a.company).filename : "",
    debriefed: !!last && (A.journal() || []).some((e) => e.type === "interview_insight" && String(e.company || "").toLowerCase() === co && String(e.date || "").slice(0, 10) >= last) };
}
const thinking = (id) => `<div class="think" role="status"><i></i>${esc(running[id].msg)}</div><button type="button" class="btn" data-j="stop">Stop</button>`;
const trouble = (id) => (failed[id] ? `<div class="tnotice bad" role="alert"><b>${esc(failed[id][0])}</b> <span>${esc(failed[id][1])}</span></div>` : "");
/** The boxes for what's missing: a posting, or a résumé when no history is saved. */
function asks(a) {
  return `${posting(a) ? "" : `<div><label class="f" for="jPosting">The job posting</label><textarea id="jPosting" rows="${a.company && a.role ? 3 : 6}" placeholder="A link, or a title and company, and Claude looks it up. Or paste the whole posting."></textarea>${a.company && a.role ? `<button type="button" class="btn ghost small" data-j="lookup">Have Claude find it</button>` : ""}</div>`}
    ${resumeBox()}`;
}
const resumeBox = () => (T.hasSaved() || resume ? "" : `<div><label class="f" for="jResume">Your résumé</label><textarea id="jResume" rows="6" placeholder="Paste your résumé. It's used for this visit and not saved."></textarea><p class="small"><a href="#setup" data-go="setup">Have Claude find my résumé instead</a></p></div>`);
/** The next round still ahead, if one is dated. */
const nextRound = (a) => (a.interviewRounds || []).filter((r) => r.date && r.date >= today()).sort((x, y) => x.date.localeCompare(y.date))[0];
const roundName = (r) => (r?.type && r.type !== "other" ? String(r.type).replace(/_/g, " ") : "");
/** The prep sheet as a set for Print Shop. The date is the next round's, when it's the round the sheet was made for. */
function prepSet(a) {
  const p = work(a.id).prep, s = p && T.readPrep(p.sheet), r = nextRound(a); if (!s) return "";
  return window.CCPrint.set({ job: a, prep: { round: typeof p.round === "string" ? p.round : "", sheet: s }, date: r && roundName(r) === p.round ? r.date : "" });
}
/** The prep sheet kept with a job. Open on the day and the day before; folded otherwise. */
function prepHTML(a) {
  const id = a.id, p = work(id).prep, s = p && T.readPrep(p.sheet), note = prepping[id] ? `<div class="think" role="status"><i></i>Writing your prep sheet…</div><button type="button" class="btn ghost small" data-j="prepstop">Stop</button>`
    : prepFailed[id] ? `<div class="tnotice bad" role="alert"><b>${esc(prepFailed[id][0])}</b> <span>${esc(prepFailed[id][1])}</span></div><div class="acts"><button type="button" class="btn ghost small" data-j="prep">Try again</button></div>` : "";
  if (!s) return note || (prepAsks[id] && resumeBox() ? `<div><h3>Your prep sheet</h3>${resumeBox()}<div class="acts"><button type="button" class="btn go" data-j="prep">Write my prep sheet</button></div></div>` : "");
  const soon = nextRound(a), days = soon ? (new Date(soon.date) - new Date(today())) / 864e5 : 9, open = sheetOpen[id] ?? days <= 1;
  return `<details class="prepsheet"${open ? " open" : ""}><summary>Your prep sheet</summary><p class="muted">Made ${esc(A.fmtDate(p.at))}${p.round ? ` for the ${esc(p.round)}${/screen|interview|call/.test(p.round) ? "" : " round"}` : ""}</p>
    ${s.lead ? `<h4>Get this across</h4><p>${esc(s.lead)}</p>` : ""}
    <h4>Likely questions</h4><ol>${s.qs.map((q) => `<li><b>${esc(q.q)}</b><p>${esc(q.a)}</p>${q.check ? `<p class="muted">Check “${esc(q.check)}” before you say it. It isn't in your history.</p>` : ""}</li>`).join("")}</ol>
    ${s.gaps.length ? `<h4>If they press on a gap</h4><ul>${s.gaps.map((g) => `<li><b>${esc(g.gap)}</b><p>${esc(g.say)}</p></li>`).join("")}</ul>` : ""}
    ${s.ask.length ? `<h4>Ask them</h4><ul>${s.ask.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${note || `<p class="acts"><button type="button" class="link" data-j="prepnew">Make a new one</button><button type="button" class="link" data-j="prepdrop">Remove</button></p>
    <p class="acts"><a class="link" href="${esc(window.CCPrint.link(prepSet(a)))}" target="_blank" rel="noopener noreferrer">Print it</a><button type="button" class="link" data-j="prepfile">Save it as a file</button></p>
    <p class="muted small">Print it opens Print Shop, a free page at brokenbranch.dev, with this sheet and one for notes. The words go in the link, so anyone you give that link to can read them. Print Shop keeps a copy in this browser only if you save or change it there.</p>`}</details>`;
}
/** Opens the saved sheet, or writes one. The old sheet stays until the new one is complete. */
async function prep(a, again = false) {
  let id = a.id; if (prepping[id]) return;
  if (work(id).prep && !again) { sheetOpen[id] = true; draw(id); const s = $("#jobStep .prepsheet summary"); s?.focus({ preventScroll: true }); s?.scrollIntoView({ block: "start" }); return; }
  const r = $("#jResume")?.value.trim(); if (r) resume = r;
  if (!T.hasSaved() && !resume) { prepAsks[id] = true; draw(id); $("#jResume")?.focus(); return; }
  delete prepFailed[id]; const mine = gen, ctl = new AbortController(), kept = () => mine === gen && !!app(id), round = roundName(nextRound(a)), co = a.company.toLowerCase();
  prepping[id] = { ctl, to: (n) => { id = n; } }; draw(id); $("#jobStep [data-j=prepstop]")?.focus({ preventScroll: true });
  try {
    const notes = (A.journal() || []).filter((e) => e.type === "interview_insight" && co && String(e.company || "").toLowerCase() === co).slice(-3).map((e) => e.summary || "");
    const sheet = await T.runPrep({ job: { role: a.role, company: a.company, round }, posting: posting(a), resume, fit: work(id).fit, notes, signal: ctl.signal }); if (!kept()) return;
    A.setWork(id, { ...work(id), prep: { at: today(), round, sheet } }); sheetOpen[id] = true; A.announce("Your prep sheet is ready. It's kept with this job.");
  } catch (e) { if (kept() && !T.quiet(e)) prepFailed[id] = T.errCopy(e); }
  finally { if (mine === gen) { delete prepping[id]; draw(id); A.changed(id); if (isOpen(id) && stepOf(app(id) || a) === "interview" && document.activeElement === document.body) $("#jobStep .prepsheet summary, #jobStep [data-j=prep], #jobStep [data-q=prep]")?.focus({ preventScroll: true }); } }
}
/** The smaller tools a step holds, one plain row each. */
const also = (xs) => `<div class="alsohere"><h3>Also for this step</h3><ul>${xs.map(([q, a, b]) => `<li><button type="button" data-q="${q}"><b>${a}</b><span>${b}</span></button></li>`).join("")}</ul></div>`;
function panel(a) {
  const id = a.id, w = work(id), s = stepOf(a), run = running[id];
  if (s === "fit") {
    if (run?.what === "fit") return thinking(id);
    if (!w.fit && w.first?.needs?.length) { const f = w.first, yes = f.needs.filter((n) => n.proof.length).length;
      return `<h2>First look: ${esc(f.label)}</h2>${f.why ? `<p>${esc(f.why)}</p>` : ""}${f.watch ? `<p><b>Check first:</b> ${esc(f.watch)}</p>` : ""}<p>Your history shows ${yes} of ${f.needs.length} things they ask for${f.full ? "" : ", from a short listing"}.</p><ul class="fneeds">${window.CCNeeds(f.needs)}</ul><p>The full check gives a verdict you can plan on, and the two gaps to fix first.</p>${posting(a) ? "" : `<p class="small">Claude finds the full posting first.</p>`}${resumeBox()}${trouble(id)}<div class="acts"><button class="btn go" data-j="fit">Do the full check</button></div>${posting(a) ? "" : `<details class="ownpost"${failed[id] || $("#jPosting")?.value ? " open" : ""}><summary>Add the posting yourself</summary><label class="f" for="jPosting">The job posting</label><textarea id="jPosting" rows="4" placeholder="A link, or the whole posting."></textarea></details>`}`; }
    if (!w.fit) return `<h2>Do you fit this one?</h2><p>Claude sets the posting beside your history: an honest verdict, what your history proves, and the two gaps to fix first.</p>${asks(a)}${trouble(id)}<div class="acts"><button class="btn go" data-j="fit">Check my fit</button></div>`;
    const f = T.readFit(w.fit);
    return `${T.fitBody(f)}${asks(a)}${trouble(id)}${run ? thinking(id) : `<div class="acts">${w.cv ? `<button class="btn go" data-j="see">See my résumé</button>` : `<button class="btn${f.v === "long shot" ? "" : " go"}" data-j="write">Write my résumé</button>`}</div>`}
      ${also([["talk", "Talk it through", "Ask why, or tell Claude what it missed"], ["recheck", "Check again", "After your history or the posting changes"], ...(T.hasSaved() || !resume ? [] : [["save", "Save my history", "Claude copies it in, so you never paste it again"]])])}`;
  }
  if (s === "apply") {
    const more = also([["letter", "Cover letter", "Short, built from two things you really did"], ["answer", "Application questions", "Paste the form's questions and get answers that fit"]]);
    if (run) return thinking(id);
    if (w.cv && needs[id] && !T.hasSaved() && !resume) return `<h2>Your résumé, to write from</h2><p>Your pasted résumé wasn't saved, so paste it once more.</p>${asks(a)}${trouble(id)}<div class="acts"><button class="btn go" data-j="write">Write it again</button></div>`;
    if (w.cv) return `${trouble(id)}${T.cvs.html(w.cv, { company: a.company, arrive: !!w.fit && T.surefire(T.readFit(w.fit)), url: httpsUrl(a.postingUrl), saves: T.hasSaved(), sent: id !== "draft" && a.status === "discovered" && facts(a).cv === "ready" && facts(a).cvNew ? id : "" })}${more}`;
    // Already sent: say so first, and don't ask for anything.
    if (a.status !== "discovered" && !boxed[id] && !failed[id]) return `<h2>${a.dateApplied ? `Sent ${esc(A.fmtDate(a.dateApplied))}.` : "Already sent."}</h2><p>${a.tailoredResumeVersion ? `You sent ${esc(a.tailoredResumeVersion)}.` : "The résumé you used isn't saved here."}</p><div class="acts"><button class="link" data-j="boxes">Write a résumé for it anyway</button></div>${more}`;
    return `<h2>Your résumé for this job</h2><p>Claude rewords your real history toward this posting and marks every line that answers a must-have. Nothing is invented${w.fit ? "." : ", and your fit is checked first so the marks mean something."}</p>${asks(a)}${trouble(id)}<div class="acts"><button class="btn go" data-j="write">${w.fit ? "Write my résumé" : "Check my fit and write it"}</button></div>${more}`;
  }
  if (s === "interview") {
    const rounds = a.interviewRounds || [], gaps = w.fit ? T.readFit(w.fit).gs : [];
    const co = a.company.toLowerCase(), notes = (A.journal() || []).filter((e) => e.type === "interview_insight" && co && String(e.company || "").toLowerCase() === co && (!e.role || e.role === a.role)).slice(-3).reverse();
    return `<h2>Say it out loud first</h2>${gaps.length ? `<p>They'll go after what your fit check found: ${gaps.map((g) => `<span class="gapt">${esc(g.gap)}</span>`).join(" and ")}.</p>` : `<p>Five questions for this role, one at a time, with honest feedback on each answer.</p>`}
      <div class="acts"><button class="btn go" data-q="practice">Practice the interview</button></div>
      ${prepHTML(a)}
      ${rounds.length ? `<div><h3>Rounds</h3><ul>${rounds.map((r) => `<li>${esc(String(r.type || "interview").replace(/_/g, " "))}${r.date ? ", " + esc(A.fmtDate(r.date)) : ""}${r.interviewers?.length ? ", " + esc(r.interviewers.join(", ")) : ""}${r.outcome ? ", " + esc(r.outcome) : ""}</li>`).join("")}</ul></div>` : ""}
      ${notes.length ? `<div><h3>What you learned</h3><ul>${notes.map((e) => `<li>${esc(e.summary || "")}</li>`).join("")}</ul></div>` : ""}
      ${also([...(w.prep || prepping[id] || prepAsks[id] || prepFailed[id] ? [] : [["prep", "Prep sheet", "Likely questions, your stories, what to ask them"]]), ["debrief", "Debrief", "What landed, what to sharpen, who to thank"]])}`;
  }
  const o = a.offer || {}, cur = o.currency && o.currency !== "USD" ? ` ${o.currency}` : "", n = (x) => Number(x).toLocaleString("en-US") + cur;
  const known = [o.baseSalary && ["Base", n(o.baseSalary)], o.bonus && ["Bonus", n(o.bonus)], o.equity && ["Equity", o.equity], o.startDate && ["Start", A.fmtDate(o.startDate)], o.expiresDate && ["Answer by", A.fmtDate(o.expiresDate)]].filter(Boolean);
  return `<h2>${known.length || ["offer", "negotiating", "accepted"].includes(a.status) ? "Before you say yes" : "No offer yet"}</h2><p>${known.length ? "What's saved with this job:" : `${["offer", "negotiating", "accepted"].includes(a.status) ? "Say" : "When one comes, say"} your counter out loud first. Claude plays the recruiter and hands you the script.`}</p>
    ${known.length ? `<ul class="facts">${known.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul>` : ""}
    <div class="acts"><button class="btn go" data-q="offer">Rehearse the call</button></div>
    ${also([["weigh", "Weigh the whole offer", "Total pay, benefits and what matters to you"]])}`;
}
/** Draws the steps and the open one into the job's page, if that job is still the one open. */
function draw(id) {
  const a = app(id), box = $("#jobStep"); if (!a || $("#drawer").dataset.app !== id) return;
  const s = stepOf(a), small = labels(a), typed = ["jPosting", "jResume"].map((k) => [k, $("#" + k)?.value]);
  $("#jobSteps").innerHTML = STEPS.map(([k, name]) => `<a href="#job-${esc(id)}-${k}" data-go="job-${esc(id)}-${k}" data-step="${k}"${small[k] ? ` class="done"` : ""}${k === s ? ` aria-current="step"` : ""}><b>${name}</b><small>${esc(small[k] || blank(a, k))}</small></a>`).join("");
  if (box.dataset.of === id) for (const [k, v] of typed) if (v !== undefined) (drafts[id] ||= {})[k] = v;
  const said = box.dataset.of === id && $("#cvAsks") ? { open: $("#cvAsks").open, v: Object.fromEntries([...$("#cvAsks").querySelectorAll("textarea")].map((t) => [t.previousElementSibling.textContent, t.value])) } : null;
  const ed = box.dataset.of === id && $("#cvEdit"), was = ed && { at: ed.dataset.at, v: ed.value };
  box.dataset.of = id; box.innerHTML = panel(a); if (was && $("#cvEdit")?.dataset.at === was.at) $("#cvEdit").value = was.v; if (said && $("#cvAsks")) { $("#cvAsks").open = said.open; for (const t of $("#cvAsks").querySelectorAll("textarea")) t.value = said.v[t.previousElementSibling.textContent] || ""; } for (const [k, v] of Object.entries(drafts[id] || {})) if ($("#" + k)) $("#" + k).value = v;
  box.classList.toggle("fresh", fresh === id && s === "fit" && !!work(id).fit); if (s === "fit" && work(id).fit && !running[id]) fresh = "";
  box.setAttribute("aria-label", STEPS.find(([k]) => k === s)[1]);
}
const isOpen = (id) => $("#drawer").dataset.app === id && !$("#drawer").hidden;
function show(id, step) { if (STEPS.some(([k]) => k === step)) { if (at[id] !== step) delete failed[id]; at[id] = step; } draw(id); }
/** Moves an open job to a step from here, and its address with it. */
function move(id, step) { at[id] = step; if (isOpen(id)) A.moved(id, step); draw(id); }
const focusResult = (id) => { if (isOpen(id)) ($("#cvTitle") || $("#jobStep"))?.focus({ preventScroll: true }); };
/** Fit check, the résumé, or both in turn; each result is kept with the job as it arrives. */
async function run(a, want, given = "") {
  let id = a.id; if (running[id]) return; // a draft kept meanwhile changes it (rename)
  let p = $("#jPosting")?.value.trim(); const r = given || $("#jResume")?.value.trim(), boxes = isOpen(id);
  if (!p && want === "fit" && !work(id).fit && work(id).first && $("#jPosting") && a.role && a.company) p = `${a.role} at ${a.company}`; // Claude looks for it, so nobody has to paste
  if (boxes && (($("#jPosting") && !p) || ($("#jResume") && !r))) { failed[id] = [!p && $("#jPosting") ? "Paste the job posting first." : "Paste your résumé first.", ""]; draw(id); return; }
  if (r) resume = r;
  if (p && A.canLookUp(p)) {
    const look = new AbortController(), g0 = gen, asked = p; running[id] = { ctl: look, msg: "Looking up the posting…", what: want === "fit" ? "fit" : "cv", to: (n) => { id = n; } }; delete failed[id]; draw(id); let why = null;
    try { const got = await A.lookUp(p, look.signal); if (g0 !== gen || !app(id)) return; p = got.text; A.found(id, got); if (got.closed) why = [`${got.company} looks closed.`, "Claude found the posting, but it may no longer be open. Press the button again to go on anyway."]; }
    catch (e) { if (g0 !== gen || !app(id)) return; why = T.quiet(e) || e?.code === "cancelled" ? [] : e?.message && !e.code ? [e.message, ""] : T.errCopy(e); }
    finally { if (g0 === gen) delete running[id]; }
    if (why) { (drafts[id] ||= {}).jPosting = p; draw(id); if ($("#jPosting")) $("#jPosting").value = p; if (why.length) failed[id] = why; else delete failed[id]; draw(id); $("#jPosting")?.focus({ preventScroll: true }); return; }
    if (asked !== p) draw(id);
  }
  if (!T.hasSaved() && !resume) { needs[id] = true; draw(id); $("#jResume")?.focus(); return; } // a kept résumé outlives the visit its source was pasted in
  delete needs[id];
  if (extra[id]) { resume += asLines(extra[id]); delete extra[id]; }
  if (p) A.setWork(id, { ...work(id), posting: p });
  delete failed[id];
  at[id] ||= stepOf(a); // the page stays on this step when a result changes where the job would open
  const mine = gen, ctl = new AbortController(), text = p || posting(a), was = work(id).cv;
  const say = (what, msg) => { running[id] = { ctl, msg, what, to: (n) => { id = n; } }; draw(id); };
  const kept = () => mine === gen && !!app(id); // not after Delete everything, or once the job is gone
  if (want === "resume") move(id, "apply");
  try {
    let fit = want === "fit" ? null : work(id).fit;
    if (!fit) {
      say("fit", "Reading the posting against your history…");
      fit = (await T.runFit({ resume, posting: text, signal: ctl.signal })).r; if (!kept()) return;
      const f = T.readFit(fit); A.setWork(id, { ...work(id), fit }); A.named({ role: f.role, company: f.company }, id);
      fresh = id; A.announce(`Verdict: ${f.v}. ${f.why}`);
      if (want === "fit" && (was || !T.surefire(f))) return; // a résumé already here stays as it is
    }
    say("cv", want === "fit" ? "You prove every must-have, so Claude is already writing the résumé…" : "Writing your résumé from your real history…");
    const cv = await T.runCv({ resume, posting: text, fit, signal: ctl.signal, was }); if (!kept()) return;
    A.setWork(id, { ...work(id), cv }); A.announce("Your résumé is ready.");
    if (was) A.showUndo(T.cvs.own(was).length ? "Written again, with your own wording kept." : "Written again.", () => { A.setWork(id, { ...work(id), cv: was }); draw(id); A.changed(id); });
  } catch (e) { if (kept() && !T.quiet(e)) failed[id] = T.errCopy(e); }
  finally { if (mine === gen) { delete running[id]; draw(id); A.changed(id); if (want === "resume" || !work(id).cv) focusResult(id); } }
}
/** Clicks inside a job's page. True when handled here. */
function click(e, id) {
  const a = app(id); if (!a) return false;
  const j = e.target.closest("[data-j]")?.dataset.j, q = e.target.closest("[data-q]")?.dataset.q;
  if (j === "stop") running[id]?.ctl.abort();
  if (j === "fit" || q === "recheck") run(a, "fit");
  if (j === "lookup") { $("#jPosting").value = `${a.role} at ${a.company}`; run(a, stepOf(a) === "fit" ? "fit" : "resume"); }
  if (j === "write") run(a, "resume");
  if (j === "boxes") { boxed[id] = true; if (!asks(a).trim()) return run(a, "resume"), true; draw(id); ($("#jobStep textarea") || $("#jobStep .btn"))?.focus({ preventScroll: true }); }
  if (j === "see") { move(id, "apply"); focusResult(id); window.scrollTo({ top: 0 }); }
  if (j === "prep" || j === "prepnew") prep(a, true);
  if (q === "prep") prep(a);
  if (j === "prepstop") prepping[id]?.ctl.abort();
  if (j === "prepfile") A.download({ kind: "md", filename: `Prep sheet ${a.company || a.role || ""}`.trim() + ".md", content: prepSet(a) }, e.target.closest("[data-j]"));
  if (j === "prepdrop") { const was = work(id).prep; A.setWork(id, { ...work(id), prep: undefined }); draw(id); A.changed(id); A.showUndo("Prep sheet removed.", () => { A.setWork(id, { ...work(id), prep: was }); draw(id); A.changed(id); }); $("#jobStep [data-q=prep]")?.focus({ preventScroll: true }); }
  const sum = e.target.closest(".prepsheet > summary"); if (sum) sheetOpen[id] = !sum.parentNode.open;
  if (q === "talk") A.talkFit({ resume, posting: posting(a), check: T.fitText(T.readFit(work(id).fit)) });
  if (q === "save") A.keepResume(resume, id);
  const b = e.target.closest("[data-cv]");
  if (b) T.cvClick(b, work(id).cv, a.company, (cv) => { A.setWork(id, { ...work(id), cv }); draw(id); A.changed(id); ($("#jobStep .checkone h3") || $("#jobStep [data-cv=word]"))?.focus({ preventScroll: true }); }, () => run(a, "resume"), () => draw(id), (said) => stronger(a, said));
  return !!(j || b || ["recheck", "talk", "save", "prep"].includes(q));
}
const asLines = (said) => "\n\n" + said.map((x) => `${x.q} ${x.a}`).join("\n");
/** Answers become part of the history (or of this visit's résumé), then the résumé is written again from it. */
async function stronger(a, said) {
  const mine = gen, id = a.id;
  if (T.hasSaved()) { const err = await A.answers(said); if (mine !== gen) return; if (err) { failed[id] = [err, "What you typed is still here."]; draw(id); return; } }
  else if (resume) resume += asLines(said);
  else { extra[id] = said; boxed[id] = needs[id] = true; draw(id); $("#jResume")?.focus(); return; }
  run(a, "resume");
}
/** A draft was kept: what was typed or is still running goes on under its new id. */
function rename(from, to) { if (prepping[from]) { prepping[to] = prepping[from]; delete prepping[from]; prepping[to].to(to); } for (const o of [at, failed, drafts, prepFailed, prepAsks, sheetOpen]) if (o[from]) { o[to] = o[from]; delete o[from]; } if (running[from]) { running[to] = running[from]; delete running[from]; running[to].to(to); } if (fresh === from) fresh = to; }
function drop(id) { running[id]?.ctl.abort(); prepping[id]?.ctl.abort(); for (const o of [at, failed, drafts, boxed, needs, extra, prepFailed, prepAsks, sheetOpen]) delete o[id]; }
function forget() { gen++; resume = ""; fresh = ""; for (const o of [at, failed, drafts, boxed, needs, extra, prepFailed, prepAsks, sheetOpen]) for (const k of Object.keys(o)) delete o[k]; for (const k of Object.keys(prepping)) { prepping[k].ctl.abort(); delete prepping[k]; } for (const k of Object.keys(running)) { running[k].ctl.abort(); delete running[k]; } }
/** For the practice interview: this job's posting, résumé and gaps. */
const forTool = (a) => ({ saved: a.id !== "draft", role: a.role, company: a.company, posting: posting(a), resume: T.hasSaved() ? "" : resume, gaps: work(a.id).fit ? T.readFit(work(a.id).fit).gs : [] });
return { STEPS, useResume: (t) => { if (t) resume = t; }, hasResume: () => T.hasSaved() || !!resume, draw, show, run, prep, click, rename, drop, forget, labels, blank, facts, stepOf, forTool, busy: (id) => !!running[id] };
};
