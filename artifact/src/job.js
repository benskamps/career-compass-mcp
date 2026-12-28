// A job's page, opened from the board: Fit, Résumé, Interview, Offer above the saved stage.
// The steps read the stage and what is kept with the job; they never change the stage.
//
// What a job keeps (A.work): { posting, fit, cv }. Runs happen only when the person presses a
// button here, except the résumé for a strong fit with every must-have met, which is written at once.
window.CCJob = (A, T) => {
const { $, esc } = A;
const STEPS = [["fit", "Fit"], ["resume", "Résumé"], ["interview", "Interview"], ["offer", "Offer"]];
const at = {};     // the step the person opened, per job, for this visit
const running = {}; // per job: { ctl, msg }
const failed = {};  // per job: [what happened, next step]
const pasted = {};  // per job: a résumé pasted here, for this visit only
const drafts = {};  // per job: text typed in those boxes but not used yet
let gen = 0;
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const app = (id) => A.srv()?.getStore().pipeline.applications.find((a) => a.id === id);
const work = (id) => A.work(id) || {};
const posting = (a) => a.postingText || work(a.id).posting || "";
const httpsUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");
function opensOn(a) {
  if (["screening", "interviewing"].includes(a.status)) return "interview";
  if (["offer", "negotiating", "accepted"].includes(a.status)) return "offer";
  if (a.status === "applied") return "resume";
  return a.status === "discovered" && work(a.id).cv ? "resume" : "fit";
}
const stepOf = (a) => at[a.id] || opensOn(a);
function labels(a) {
  const w = work(a.id), rounds = a.interviewRounds || [];
  const next = rounds.filter((r) => r.date && r.date >= today()).sort((x, y) => x.date.localeCompare(y.date))[0];
  const v = w.fit ? T.readFit(w.fit).v : "";
  return {
    fit: { strong: "Strong", stretch: "A stretch", "long shot": "A long shot" }[v] || "Not checked",
    resume: w.cv ? (T.cvs.nextCheck(w.cv) ? "One thing to check" : "Ready") : "Not written",
    interview: next ? A.fmtDate(next.date) : rounds.length ? `${rounds.length} logged` : "Not started",
    offer: a.offer?.expiresDate ? `Decide by ${A.fmtDate(a.offer.expiresDate)}` : a.offer || ["offer", "negotiating"].includes(a.status) ? "In hand" : a.status === "accepted" ? "Accepted" : "None yet",
  };
}
const thinking = (id) => `<div class="think" role="status"><i></i>${esc(running[id].msg)}</div><button type="button" class="btn" data-j="stop">Stop</button>`;
const trouble = (id) => (failed[id] ? `<div class="tnotice bad" role="alert"><b>${esc(failed[id][0])}</b> <span>${esc(failed[id][1])}</span></div>` : "");
/** The boxes for what's missing: a posting, or a résumé when no history is saved. */
function asks(a) {
  const noPosting = !posting(a), noResume = !T.hasSaved() && !pasted[a.id] && !T.sessionResume(a.id);
  return `${noPosting ? `<div><label class="f" for="jPosting">The job posting</label><textarea id="jPosting" rows="6" placeholder="Paste the full posting. It's kept with this job."></textarea></div>` : ""}
    ${noResume ? `<div><label class="f" for="jResume">Your résumé</label><textarea id="jResume" rows="6" placeholder="Paste your résumé. It's used for this visit and not saved."></textarea></div>` : ""}`;
}
function panel(a) {
  const id = a.id, w = work(id), s = stepOf(a);
  if (s === "fit") {
    if (running[id]?.step === "fit") return thinking(id);
    if (!w.fit) return `<h2>Do you fit this one?</h2><p>Claude sets the posting beside your history: an honest verdict, what your history proves, and the two gaps to fix first.</p>${asks(a)}${trouble(id)}<div class="acts"><button class="btn go" data-j="fit">Check my fit</button></div>`;
    const f = T.readFit(w.fit);
    return `${T.fitBody(f)}${asks(a)}${trouble(id)}<div class="acts">${w.cv ? `<button class="btn go" data-j="see">See my résumé</button>` : `<button class="btn go" data-j="write">Write my résumé</button>`}<button class="btn" data-q="practice">Practice this interview</button><button class="btn" data-j="talk">Talk it through</button><button class="btn ghost" data-j="fit">Check again</button></div>`;
  }
  if (s === "resume") {
    if (running[id]) return thinking(id);
    if (w.cv) return `${trouble(id)}${T.cvs.html(w.cv, { company: a.company, arrive: !!w.fit && T.surefire(T.readFit(w.fit)), url: httpsUrl(a.postingUrl) })}`;
    return `<h2>${a.status === "discovered" ? "Your résumé for this job" : "No résumé written here yet"}</h2><p>Claude rewords your real history toward this posting and marks every line that answers a must-have. Nothing is invented${w.fit ? "." : ", and your fit is checked first so the marks mean something."}</p>${asks(a)}${trouble(id)}<div class="acts"><button class="btn go" data-j="write">${w.fit ? "Write my résumé" : "Check my fit and write it"}</button></div>`;
  }
  if (s === "interview") {
    const rounds = a.interviewRounds || [], gaps = w.fit ? T.readFit(w.fit).gs : [];
    const co = a.company.toLowerCase(), notes = (A.srv().getStore().journal || []).filter((e) => e.type === "interview_insight" && String(e.company || "").toLowerCase() === co && (!e.role || e.role === a.role)).slice(-3).reverse();
    return `<h2>Get ready for the interview</h2>${gaps.length ? `<p>The interviewer will go after what your fit check found: ${gaps.map((g) => `<span class="gapt">${esc(g.gap)}</span>`).join(" and ")}.</p>` : `<p>Five questions for this role, with honest feedback on each answer.</p>`}
      ${rounds.length ? `<div><h3>Rounds</h3><ul>${rounds.map((r) => `<li>${esc(r.type.replace(/_/g, " "))}${r.date ? ", " + esc(A.fmtDate(r.date)) : ""}${r.interviewers?.length ? ", " + esc(r.interviewers.join(", ")) : ""}${r.outcome ? ", " + esc(r.outcome) : ""}</li>`).join("")}</ul></div>` : ""}
      ${notes.length ? `<div><h3>From your journal</h3><ul>${notes.map((e) => `<li>${esc(e.summary || "")}</li>`).join("")}</ul></div>` : ""}
      <div class="acts"><button class="btn go" data-q="practice">Practice the interview</button><button class="btn" data-q="prep">Prep with Claude</button><button class="btn" data-q="debrief">Debrief one I had</button></div>`;
  }
  const o = a.offer || {}, cur = o.currency && o.currency !== "USD" ? ` ${o.currency}` : "", n = (x) => Number(x).toLocaleString("en-US") + cur;
  const facts = [o.baseSalary && ["Base", n(o.baseSalary)], o.bonus && ["Bonus", n(o.bonus)], o.equity && ["Equity", o.equity], o.startDate && ["Start", A.fmtDate(o.startDate)], o.expiresDate && ["Decide by", A.fmtDate(o.expiresDate)]].filter(Boolean);
  return `<h2>${facts.length || ["offer", "negotiating", "accepted"].includes(a.status) ? "Before you say yes" : "No offer yet"}</h2><p>${facts.length ? "What's saved with this job:" : "When one comes, practice the counter out loud first. Claude plays the recruiter and hands you the script."}</p>
    ${facts.length ? `<ul class="facts">${facts.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul>` : ""}
    <div class="acts"><button class="btn go" data-q="offer">Rehearse the offer call</button><button class="btn" data-q="weigh">Weigh the offer</button></div>`;
}
/** Draws the steps and the open one into the job's page, if that job is still the one open. */
function draw(id) {
  const a = app(id), box = $("#jobStep"); if (!a || !box || $("#drawer").dataset.app !== id) return;
  const s = stepOf(a), small = labels(a), typed = ["jPosting", "jResume"].map((k) => [k, $("#" + k)?.value]);
  $("#jobSteps").innerHTML = STEPS.map(([k, name]) => `<button type="button" data-step="${k}"${k === s ? ` aria-current="step"` : ""}><b>${name}</b><small>${esc(small[k])}</small></button>`).join("");
  for (const [k, v] of typed) if (v !== undefined) (drafts[id] ||= {})[k] = v;
  box.innerHTML = panel(a); for (const [k, v] of Object.entries(drafts[id] || {})) if ($("#" + k)) $("#" + k).value = v;
  box.setAttribute("aria-label", STEPS.find(([k]) => k === s)[1]);
}
const open = (id) => $("#drawer").dataset.app === id && !$("#drawer").hidden;
function go(id, step, focus) { at[id] = step; delete failed[id]; draw(id); if (focus && open(id)) ($("#cvTitle") || $("#jobStep"))?.focus({ preventScroll: true }); }
/** Fit check, the résumé, or both in turn; each result is kept with the job as it arrives. */
async function run(a, want) {
  const id = a.id; if (running[id]) return;
  const p = $("#jPosting")?.value.trim(), r = $("#jResume")?.value.trim();
  if (($("#jPosting") && !p) || ($("#jResume") && !r)) { failed[id] = [!p && $("#jPosting") ? "Paste the job posting first." : "Paste your résumé first.", ""]; draw(id); return; }
  if (p && T.linkOnly(p)) { failed[id] = ["That's a link.", "Career Compass can't open links here, so paste the posting's text instead."]; draw(id); return; }
  if (r) pasted[id] = r;
  if (p) A.setWork(id, { ...work(id), posting: p });
  delete failed[id];
  const mine = gen, ctl = new AbortController(), resume = pasted[id] || T.sessionResume(id) || "", text = p || posting(a);
  const say = (step, msg) => { running[id] = { ctl, msg, step }; at[id] = step; draw(id); };
  const kept = () => mine === gen && !!app(id); // not after Delete everything, or once the job is gone
  try {
    let fit = want === "fit" ? null : work(id).fit;
    if (!fit) {
      say("fit", "Reading the posting's requirements against your history…");
      fit = (await T.runFit({ resume, posting: text, signal: ctl.signal })).r; if (!kept()) return;
      A.setWork(id, { ...work(id), fit, cv: undefined }); A.announce(`Verdict: ${T.readFit(fit).v}.`);
      if (want === "fit" && !T.surefire(T.readFit(fit))) return;
    }
    say("resume", want === "fit" ? "Your history covers every must-have, so Claude is writing the résumé…" : "Writing your résumé from your real history…");
    const cv = await T.runCv({ resume, posting: text, fit, signal: ctl.signal }); if (!kept()) return;
    A.setWork(id, { ...work(id), cv }); A.announce("Your résumé is ready.");
  } catch (e) { if (kept() && !T.quiet(e)) failed[id] = T.errCopy(e); }
  finally { if (mine === gen) { delete running[id]; draw(id); if (open(id)) ($("#cvTitle") || $("#jobStep"))?.focus({ preventScroll: true }); } }
}
/** Clicks inside a job's page. True when handled here. */
async function click(e, id) {
  const st = e.target.closest("[data-step]"); if (st) { go(id, st.dataset.step); $(`#jobSteps [data-step="${st.dataset.step}"]`)?.focus({ preventScroll: true }); return true; }
  const a = app(id); if (!a) return false;
  const j = e.target.closest("[data-j]")?.dataset.j;
  if (j === "stop") running[id]?.ctl.abort();
  if (j === "fit") run(a, "fit");
  if (j === "write") run(a, "resume");
  if (j === "see") go(id, "resume", true);
  if (j === "talk") A.talkFit({ resume: pasted[id] || T.sessionResume(id) || "", posting: posting(a), check: T.fitText(T.readFit(work(id).fit)) });
  const b = e.target.closest("[data-cv]");
  if (b) T.cvClick(b, work(id).cv, a.company, (cv) => { A.setWork(id, { ...work(id), cv }); draw(id); ($("#jobStep [data-cv=keep]") || $("#jobStep [data-cv=word]"))?.focus({ preventScroll: true }); }, () => run(a, "resume"));
  return !!(j || b);
}
function forget() { gen++; for (const o of [at, failed, pasted, drafts]) for (const k of Object.keys(o)) delete o[k]; for (const k of Object.keys(running)) { running[k].ctl.abort(); delete running[k]; } }
return { draw, click, forget };
};
