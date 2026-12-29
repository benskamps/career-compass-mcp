// Proof in 3D: the same jobs and résumés, seen as a print shop you can walk through. Finds drop in through tubes,
// the desk sorts them by fit, the press prints a résumé, and finished ones hang by the door.
// It only shows what is already in the page. Its code (proof/) loads the first time someone opens it.
window.CCProof = (A, T, F) => {
const { $, esc } = A, C = window.CCFindCore;
const STOPS = [["history", "History"], ["find", "Find"], ["fit", "Fit"], ["tailor", "Tailor"], ["yours", "Yours"]];
const TUBE = { mail: "email", outlook: "email", indeed: "indeed", dice: "dice", zip: "zip", web: "web" };
const P = { stop: "history", job: null, match: null, show: null, step: "", moved: false, writing: null };
let room = null, opening = null, sound = false, html = "";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, on = () => A.here();
const count = (n, s) => `${n} ${s}${n === 1 ? "" : "s"}`;
const wait = (ms, signal) => new Promise((yes, no) => { if (signal?.aborted) return no({ code: "cancelled" }); const t = setTimeout(() => { signal?.removeEventListener("abort", stop); yes(); }, ms), stop = () => { clearTimeout(t); no({ code: "cancelled" }); }; signal?.addEventListener("abort", stop, { once: true }); });

// ─── The example: a made-up person and made-up companies ────────────────────
const ALEX = (() => {
  const W = { hosp: "Ran digital health programs across 14 hospital systems", fast: "Cut patient onboarding from 47 days to 11", buy: "Cut tool procurement from 9 months to 6 weeks", team: "Led a team of 42 serving 120 retail clients", time: "Grew on-time delivery from 81% to 97.3%", keep: "Held 118% net revenue retention for 8 quarters", dash: "Launched a capacity dashboard 94% of clinical staff use" };
  const J = (id, company, title, place, source, stage, call, label, needs, why) => ({ id, company, title, place, source, stage, fit: { call, label }, why, needs: needs.map(([need, k]) => ({ need, proof: k ? [W[k]] : [] })) });
  const jobs = [
    J("x1", "Harbor Clinic Network", "Director of Program Operations", "Austin, TX", "email", "ready", "surefire", "Sure hit", [["Healthcare operations across many sites", "hosp"], ["Shorten patient onboarding", "fast"], ["Vendor selection and procurement", "buy"], ["Dashboards leaders use", "dash"]], "Alex already runs onboarding across 14 hospital systems and cut it from 47 days to 11. That is this job."),
    J("x2", "Copperfield Health", "Senior Manager, Implementation", "Dallas, TX", "dice", "found", "strong", "Strong", [["Hospital implementations", "hosp"], ["Shorter time to go live", "fast"], ["Clinical staff adoption", "dash"], ["Scheduling software"]], "Alex has taken hospital groups live, and fast."),
    J("x3", "Northline Freight", "Head of Customer Operations", "Remote", "zip", "found", "strong", "Strong", [["Logistics operations", "time"], ["Lead 30 or more people", "team"], ["Own retention", "keep"], ["Freight brokerage"]], "The logistics years and the retention record both count here."),
    J("x4", "Lantern Learning", "VP, Customer Success", "Remote", "email", "found", "stretch", "A stretch", [["Retention record", "keep"], ["Led a success organization"], ["Knows schools"]], "The retention number is the headline. Alex hasn't led a success team yet."),
    J("x5", "Junewood Robotics", "Technical Program Manager", "Pittsburgh, PA", "indeed", "found", "long shot", "A long shot", [["Firmware releases"], ["Hardware planning"], ["Program management", "hosp"]], "This wants someone who has shipped firmware."),
  ];
  const cv = [["name", "Alex Rivera"], ["contact", "Austin, TX"], ["p", "Healthcare operations leader who runs programs across 14 hospital systems."], ["h", "Experience"], ["role", "Senior Program Manager, MedFlow", "2021 to present"], ["b", W.fast + "."], ["b", W.dash + "."], ["b", W.buy + "."], ["role", "Operations Manager, Apex Logistics", "2018 to 2021"], ["b", W.team + "."], ["b", W.time + "."], ["h", "Skills"], ["p", "Program management, vendor management, process improvement"]].map(([k, t, d]) => [k === "b" ? "li" : k, t, d || ""]);
  return { jobs, cv };
})();

// ─── The person's jobs, in the room's words ─────────────────────────────────
const sample = () => P.alex || (!A.apps().length && !F.all().length && !T.hasSaved() && !F.busy);
const stageOf = (a, w) => (["rejected", "withdrawn", "ghosted"].includes(a.status) ? "closed" : a.status === "discovered" ? (w?.cv ? "ready" : "chosen") : ["applied", "screening"].includes(a.status) ? "applied" : "interview");
function fromFit(f) { const v = T.readFit(f); return { fit: T.surefire(v) ? { call: "surefire", label: "Sure hit" } : { call: v.v, label: { strong: "Strong", stretch: "A stretch", "long shot": "A long shot" }[v.v] }, why: v.why, needs: v.ms.map((m) => ({ need: m.req, proof: m.status === "meets" && m.proof ? [m.proof.replace(/^["“]|["”]$/g, "")] : [] })) }; }
function list() {
  if (sample()) return ALEX.jobs;
  const mine = A.apps().map((a) => { const w = A.work(a.id); return { id: a.id, title: a.role, company: a.company, place: "", stage: stageOf(a, w), source: "paste", kept: true, cv: w?.cv, needs: [], ...(w?.fit ? fromFit(w.fit) : {}) }; }).filter((j) => j.stage !== "closed");
  const finds = F.all().map((j) => { const [label] = F.tag(j), b = C.band(j); return { id: j.id, title: j.title, company: j.company, place: j.location, stage: j.cv ? "ready" : "found", source: TUBE[j.via?.[0]] || "paste", cv: j.cv, needs: j.needs || [], why: j.why, watch: j.watch, link: j.link || j.mail, fit: j.hit ? { call: "surefire", label } : j.likely ? { call: "strong", label } : !j.needs ? null : b === "none" ? { call: "", label } : { call: { strong: "strong", stretch: "stretch" }[b] || "long shot", label }, find: true }; });
  return [...finds, ...mine];
}
const byId = (id) => list().find((j) => j.id === id), kept = () => list().filter((j) => (j.cv || j.stage === "ready") && ["ready", "applied", "interview"].includes(j.stage)), open = () => list().filter((j) => ["found", "chosen"].includes(j.stage));
const hasCv = (j) => !!j && (sample() ? j.id === "x1" : !!j.cv);
/** The résumé as the press sets it. A line still waiting for the person's check stays off it. */
function rows(j) {
  if (sample()) return ALEX.cv; const cv = j.cv, li = (xs) => xs.filter((l) => !l.x).map((l) => ["li", l.t, ""]);
  return [["name", cv.name || "Résumé", ""], ...(cv.contact ? [["contact", cv.contact, ""]] : []), ...(cv.summary && !cv.summary.x ? [["p", cv.summary.t, ""]] : []), ["h", "Experience", ""], ...cv.jobs.filter((x) => !x.x).flatMap((x) => [["role", [x.role, x.company].filter(Boolean).join(", "), x.dates || ""], ...li(x.lines)]), ...cv.more.flatMap((s) => { const l = li(s.lines); return l.length ? [["h", s.h, ""], ...l] : []; })];
}
const heldIn = (j) => (sample() || !j.cv ? 0 : j.cv.jobs.filter((x) => x.x).length + [...(j.cv.summary ? [j.cv.summary] : []), ...j.cv.jobs.flatMap((x) => x.lines), ...j.cv.more.flatMap((s) => s.lines)].filter((l) => l.x).length);
const card = (j) => ({ id: j.id, title: j.title, company: j.company, place: j.place, stage: j.stage, source: j.source, fit: j.fit || null, resume: hasCv(j) ? { at: "" } : null });
const hang = (cards, opts = {}) => room?.jobs(cards, { ...opts, line: cards.length ? `${cards.length} here, ${cards.filter((c) => c.fit).length} sorted` : "Jobs get sorted here" });
const who = () => (sample() ? "Alex" : A.name().split(" ")[0] || "You");
const say = (t, ms) => { if (on()) room?.say(t, ms); };
const ink = () => { const j = byId(P.job); if (!room || P.writing) return; hasCv(j) ? room.show(rows(j)) : room.clear(); };

// ─── The bell, off until asked for ──────────────────────────────────────────
const BELL = [[988, .16, 2.4], [2489, .07, 1.5], [3951, .035, .8]];
function chime(notes = BELL) { if (!sound) return; try { const a = (chime.a ||= new AudioContext()); for (const [f, v, d] of notes) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d); } } catch { /* no sound here */ } }

// ─── The panel beside the room ──────────────────────────────────────────────
const button = (p, text, cls = "btn ghost", more = "") => `<button type="button" class="${cls}" data-p="${p}" ${more}>${text}</button>`;
const tag = (f) => `<span class="ftag${f?.call === "surefire" ? " sure" : ""}">${esc(f?.label || "Not checked yet")}</span>`;
const item = (j) => `<li><button type="button" class="ppick" data-p="pick" data-id="${esc(j.id)}"><b>${esc(j.title)}</b><span>${esc([j.company, j.place].filter(Boolean).join(", "))}</span>${tag(j.fit)}</button></li>`;
const needs = (xs, n = 99) => `<ul class="fneeds">${xs.slice(0, n).map((x) => `<li><b${x.proof.length ? "" : ` class="gapt"`}>${esc(x.need)}</b><span>${x.proof.length ? esc(x.proof[0]) : "Not in the history"}</span></li>`).join("")}</ul>`;
const met = (j) => j.needs.filter((n) => n.proof.length).length;
const SCREEN = {
  history() {
    if (sample()) return `<h2>Watch how it works</h2><p>Claude finds jobs, holds each one up to a résumé, and prints a new résumé when one is a sure hit. Only words the history backs up go on the press.</p><div class="acts">${button("example", "Watch Alex's run", "btn")}${P.alex ? button("mine", "Back to my jobs") : button("look", "Find jobs for me")}</div><p class="muted small">Alex Rivera and every company here are made up.</p>`;
    const n = T.historyLines().length;
    return `<h2>Your history</h2><p>${n ? `${count(n, "line")} to work with. Claude uses these words and nothing else.` : "Save your history and Claude works from it here."}</p><div class="acts">${button("look", "Find jobs for me", "btn", F.busy ? "disabled" : "")}${button("you", "See my history")}${button("alex", "Watch an example")}</div>`;
  },
  find() { const n = list().length; return `<h2>${F.busy ? "Looking for jobs" : n ? `${count(n, "job")} so far` : "Nothing here yet"}</h2>${sample() ? `<p>Alex's jobs came from email, Indeed, Dice and ZipRecruiter.</p>` : F.busy || F.log ? `<p>${esc(F.log?.note || "Searching the places you ticked.")}</p>` : `<p>Claude looks when you ask, and only reads.</p>`}<div class="acts">${F.busy ? button("stop", "Stop") : button("look", "Find jobs for me", "btn")}</div>`; },
  fit() {
    const j = P.job && byId(P.job);
    if (!j) { const o = open(); return `<h2>${o.length ? "Closest first" : "Nothing to sort"}</h2>${o.length ? `<ul class="picks">${[...o].sort((a, b) => !!b.fit - !!a.fit).map(item).join("")}</ul>` : `<p>Find some jobs, or pick a finished one under Yours.</p>`}`; }
    return `${button("all", "All jobs", "link")}<h2>${esc(j.title)}</h2><p>${esc([j.company, j.place].filter(Boolean).join(", "))}</p><p>${tag(j.fit)}</p>${j.why ? `<p>${esc(j.why)}</p>` : ""}${j.watch ? `<p><b>Check first:</b> ${esc(j.watch)}</p>` : ""}
      <div class="acts">${hasCv(j) ? button("tailor", "See the résumé", "btn") : sample() ? "" : j.find ? button("keep", "Keep this job", "btn") : button("write", j.fit ? "Write my résumé" : "Check my fit and write it", "btn", P.writing ? "disabled" : "")}${met(j) ? button("replay", "Show me the match") : ""}${j.find ? button("pass", "Pass", "link") : ""}</div>${j.needs.length ? needs(j.needs) : `<p class="muted">Nothing to match yet.</p>`}${j.link ? `<p><a href="${esc(j.link)}" target="_blank" rel="noopener noreferrer">Open where it came from</a></p>` : ""}`;
  },
  tailor() {
    const j = byId(P.job);
    if (P.writing && P.writing.id === P.job && j) return `<h2>Setting your résumé in type</h2><p>${esc(j.title)}, ${esc(j.company)}</p>`;
    if (!hasCv(j)) return `<h2>The press is ready</h2><p>${kept().length ? "Pick a finished résumé, or choose a job to write one for." : "It starts by itself when Claude finds a sure hit. You can also choose a job."}</p><div class="acts">${button("fit", "Choose a job", "btn")}</div>`;
    const n = heldIn(j);
    return `${j.fit?.call === "surefire" ? `<p>${tag(j.fit)}</p>` : ""}<h2>${esc(j.title)}</h2><p>${esc(j.company)}</p><p>${n ? `${count(n, "line")} held back until you check ${n === 1 ? "it" : "them"}.` : sample() ? "Every line comes from Alex's history." : "It's ready. Read it through before you send it."}</p><div class="acts">${sample() ? button("look", "Find jobs for me", "btn") : j.find ? button("keep", "Keep it and open the résumé", "btn") : button("open", n ? "Check it" : "Read and download", "btn")}${met(j) ? button("replay", "Show me the match") : ""}</div>`;
  },
  yours() { const k = kept(); return `<h2>${k.length ? "Ready to go out the door" : "Nothing finished yet"}</h2>${k.length ? `<ul class="picks">${k.map(item).join("")}</ul>` : `<p>Finished résumés hang here. You take it from there and apply yourself.</p><div class="acts">${button("fit", "Choose a job", "btn")}</div>`}`; },
};
/** Needs that show different words come first, so the same line isn't used twice when others would do. */
function strongest(j, max) { const used = new Set(), first = [], rest = []; for (const n of j.needs.filter((x) => x.proof.length)) { const w = n.proof.find((x) => !used.has(x)); if (w) { used.add(w); first.push({ need: n.need, words: w }); } else rest.push({ need: n.need, words: n.proof[0] }); } return [...first, ...rest].slice(0, max); }
function matching() { const m = P.match, j = m.j; return `<h2>${m.all ? (j.fit?.call === "surefire" ? "It's a sure hit" : "Here's the match") : "Look at this one"}</h2><p>${esc(j.title)}, ${esc(j.company)}</p>${needs(m.all ? j.needs.filter((x) => x.proof.length) : strongest(j, 4).map((x) => ({ need: x.need, proof: [x.words] })), m.n)}${P.show ? button("halt", "Stop") : ""}`; }
function panel() {
  if (!on()) return;
  for (const b of $("#stops").children) b.setAttribute("aria-current", b.dataset.stop === P.stop ? "step" : "false");
  const now = P.match ? matching() : P.show ? `<h2>${esc(P.step)}</h2>${button("halt", "Stop")}` : SCREEN[P.stop](); if (now === html) return;
  const box = $("#shopBody"), at = document.activeElement, had = box.contains(at), key = had && at.dataset?.p ? `[data-p="${at.dataset.p}"]${at.dataset.id ? `[data-id="${CSS.escape(at.dataset.id)}"]` : ""}` : "";
  box.innerHTML = html = now; if (had) ((key && box.querySelector(key)) || $("#shopPanel")).focus({ preventScroll: true });
}

// ─── Walking ────────────────────────────────────────────────────────────────
function go(stop, job) { if (job !== undefined) P.job = job; P.stop = stop; if (stop === "tailor" && !hasCv(byId(P.job)) && !P.writing) P.job = kept().find(hasCv)?.id || null; if (stop === "tailor") ink(); room?.go(stop); if (stop === "tailor" && hasCv(byId(P.job)) && !P.writing) room?.look(); panel(); }
const pick = (id) => { if (!P.show && !P.match) go(hasCv(byId(id)) ? "tailor" : "fit", id); };
/** Each thing the job asks for is met by the person's own words, and those words go into the press. */
async function moment(j, signal) {
  const shown = strongest(j, innerWidth < 760 ? 3 : 4), sure = j.fit?.call === "surefire"; P.match = { j, n: 0, all: false }; P.job = j.id; P.stop = "fit"; room.say(""); room.go("fit"); room.match(card(j)); panel();
  try {
    await wait(1300, signal); for (const [i, n] of shown.entries()) { P.match.n = i + 1; room.proof(i, n.need, n.words); chime([[[523, 587, 659, 784][i], .07, .9]]); panel(); await wait(1150, signal); }
    await wait(350, signal); Object.assign(P.match, { all: true, n: 99 }); if (sure) { room.crown(`${met(j)} of ${j.needs.length} shown in ${sample() ? "Alex's" : "your"} history`); chime(); } panel(); await wait(2500, signal); room.feed(); await wait(1000, signal);
  } finally { P.match = null; room.unmatch(); panel(); }
}
/** Something the person can stop, with the room to itself. */
async function show(fn) { if (P.show || P.match || F.busy || P.writing || !room) return; const c = (P.show = new AbortController()); try { await fn(c.signal); } catch (e) { if (e?.code !== "cancelled") console.warn(e); } P.show = null; html = ""; if (P.printing) { room.clear(); P.printing = false; } sync(true); }
const replay = (j) => show(async (signal) => { await moment(j, signal); if (hasCv(j)) go("tailor", j.id); });
const example = () => show(async (signal) => {
  const step = (stop, t, line) => { P.stop = stop; P.step = t; room.go(stop); room.say(line, 0); panel(); }, up = [], jobs = ALEX.jobs, hit = jobs[0], cv = ALEX.cv;
  room.clear(); hang([], { still: true }); step("history", "Reading Alex's history", "Here's Alex's history, in type."); await wait(2200, signal);
  step("find", "Jobs coming in", "Jobs come in from mail and job sites."); await wait(1200, signal);
  for (const j of jobs) { up.push({ ...card(j), stage: "found", fit: null, resume: null }); hang([...up]); await wait(620, signal); } await wait(1200, signal);
  step("fit", "Weighing each one against Alex's history", "I hold each one up to the history."); await wait(1400, signal);
  for (const j of [...jobs].reverse()) { up.find((c) => c.id === j.id).fit = j.fit; hang([...up].sort((a, b) => !!b.fit - !!a.fit)); await wait(800, signal); }
  await moment(hit, signal); P.job = hit.id; P.printing = true; step("tailor", "Setting the résumé in type", "Alex's own words go in. A résumé comes out."); room.start(); await wait(800, signal);
  for (let i = 1; i <= cv.length; i++) { room.write(cv.slice(0, i), i / (cv.length + 1)); await wait(300, signal); }
  room.finish(cv); P.printing = false; room.ring(); chime(); room.say("Done. Every line comes from Alex's history.", 9000); await wait(900, signal);
}).then(() => { if (on() && P.stop === "tailor") room?.look(); });
/** The same check and résumé the job's own page runs, with the press turning meanwhile. */
async function write(j) {
  if (P.writing || !A.canWrite(j.id)) { A.go(`job-${j.id}-apply`); return; }
  P.writing = { id: j.id }; go("tailor", j.id); room?.start(); say("Setting this one in type.", 0); panel();
  await A.write(j.id); P.writing = null; const done = byId(j.id); html = "";
  if (hasCv(done)) { room?.finish(rows(done)); if (done.fit?.call === "surefire") { room?.ring(); chime(); } say("Done. Read it through before you send it.", 9000); } else { room?.clear(); say(""); if (on()) A.go(`job-${j.id}-apply`); }
  sync();
}

// ─── Opening the shop ───────────────────────────────────────────────────────
function sync(still) {
  if (!on()) return; if (P.job && !byId(P.job)) P.job = null;
  if (room && !P.show && !P.match) { const src = {}; for (const k of F.LOOK) if (sample() || F.isOn(k)) src[TUBE[k]] = true; const s = JSON.stringify(src); if (s !== P.src) { P.src = s; room.sources(src); } if (who() !== P.who) room.history((P.who = who())); hang(list().map(card), still ? { still: true } : {}); if (still && P.stop === "tailor") ink(); }
  panel();
}
async function enter() {
  if (!P.moved) { P.moved = true; P.stop = F.busy ? "find" : sample() || !list().length ? "history" : "fit"; } html = ""; panel();
  opening ||= (async () => {
    try {
      const [{ createRoom }, bevan] = await Promise.all([import("./proof/room3d.js"), import("./proof/bevan.js").catch(() => null)]);
      room = createRoom($("#room"), { onStop: (id) => { if (!P.show && !P.match) go(id, id === "fit" ? null : undefined); }, onCard: pick, onSheet: () => { const j = byId(P.job); if (j && !sample() && !j.find && !P.writing && !P.show) A.go(`job-${j.id}-apply`); }, reduced: calm });
      const light = () => { const t = document.documentElement.dataset.theme; room.theme(t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches); }; light();
      new MutationObserver(light).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", light);
      sync(true); room.go(P.stop); $("#shopWait").hidden = true; window.__room = room; say(sample() ? "Hi. Want to see how Alex's run went?" : "Welcome to Proof.", 7000);
      const face = bevan && new FontFace("Bevan", `url(${bevan.default})`); (face ? face.load().then((f) => document.fonts.add(f)) : Promise.resolve()).then(() => document.fonts.load("700 20px 'Schibsted Grotesk'")).then(() => { room.repaint(); P.who = null; sync(true); }).catch(() => {});
    } catch (e) { console.warn("room", e); room = null; $("#shopWait").textContent = "The 3D room can't run on this device. Everything still works from the panel."; }
  })();
  await opening; if (on()) { room?.size(); sync(true); }
}
$("#stops").innerHTML = STOPS.map(([id, name]) => `<button type="button" data-stop="${id}">${name}</button>`).join("");
$("#stops").addEventListener("click", (e) => { const id = e.target.dataset?.stop; if (id && !P.show && !P.match) go(id, id === "fit" ? null : undefined); });
$("#bell").addEventListener("click", (e) => { sound = !sound; e.currentTarget.textContent = sound ? "Bell on" : "Bell off"; e.currentTarget.setAttribute("aria-pressed", String(sound)); chime(); });
$("#shopPanel").addEventListener("click", (e) => {
  const t = e.target.closest("[data-p]"); if (!t || t.disabled) return; const j = byId(P.job);
  ({ example: () => (room ? example() : go("fit", "x1")), alex: () => { P.alex = true; P.job = null; P.stop = "history"; html = ""; sync(true); }, mine: () => { P.alex = false; P.job = null; html = ""; sync(true); }, look: () => A.go("find"), stop: F.stop, you: () => A.go("you"), halt: () => P.show?.abort(), pick: () => pick(t.dataset.id), all: () => go("fit", null), fit: () => go("fit", null), tailor: () => go("tailor"), replay: () => (room ? replay(j) : go("fit", j.id)), pass: () => { P.job = null; F.pass(j.id); go("fit", null); }, keep: () => F.keep(j.id), write: () => write(j), open: () => A.go(`job-${j.id}-apply`) })[t.dataset.p]?.();
});
return {
  enter, leave: () => { P.show?.abort(); }, forget: () => { P.show?.abort(); Object.assign(P, { job: null, alex: false, moved: false, who: null }); html = ""; room?.clear(); },
  /** What a job search is doing now, so the room can follow when it's the open page. */
  async at(what, id, signal) {
    if (what === "sync") { sync(); return; } if (!on()) return; if (!P.match) P.show?.abort();
    if (what === "find") { P.job = null; go("find"); say("Jobs come in through the tubes.", 0); }
    else if (what === "fit") { P.job = null; go("fit"); say("I hold each one up to your history.", 0); }
    else if (what === "none") { P.job = null; go("fit"); say(open().length ? "No sure hit this time. The closest one is first." : "Nothing new this time.", 9000); }
    else if (what === "hit") { const j = byId(id); if (room && j) { await moment(j, signal); P.writing = { id }; go("tailor", id); room.start(); say("This is the one. Printing it for you.", 0); } }
    else if (what === "done" || what === "rest") { const j = byId(id || P.job); P.writing = null; if (hasCv(j)) { P.job = j.id; if (what === "done") { room?.finish(rows(j)); room?.ring(); chime(); say("Done. Read it through before you send it.", 9000); await wait(calm() ? 0 : 1800, signal); } } else room?.clear(); html = ""; sync(); }
  },
};
};
