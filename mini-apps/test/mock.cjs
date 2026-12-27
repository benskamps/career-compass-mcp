// A stand-in for window.claude, injected before the page loads. opts: {visitor, delay, fail:{match:code}, reply(p) override}
module.exports = (opts = {}) => `(() => {
const O = ${JSON.stringify({ visitor: !!opts.visitor, delay: opts.delay || 60, failFirst: opts.failFirst || null, hang: !!opts.hang })};
const OVR = ${opts.reply ? opts.reply.toString() : "null"};
window.__calls = []; window.__mic = { starts: 0, stops: 0, listening: false };
const mic = { h: {}, onPartial(f){this.h.p=f}, onFinal(f){this.h.f=f}, onState(f){this.h.s=f},
  start(){ window.__mic.starts++; window.__mic.listening = true; this.h.s?.({state:"listening"}); setTimeout(()=>this.h.p?.({text:"spoken words"}),10); return Promise.resolve(); },
  stop(){ window.__mic.stops++; window.__mic.listening = false; this.h.s?.({state:"idle",reason:"stopped"}); return Promise.resolve(); } };
const tts = { speak(){ return Promise.resolve(); }, stop(){ window.__ttsStops = (window.__ttsStops||0)+1; } };
function canned(p) {
  if (OVR) { const v = OVR(p); if (v !== undefined) return v; }
  if (p.includes("fit check")) return {role:"Product Ops Lead",company:"Acme",verdict:"strong",why:"Clears every knockout.",knockouts:[{req:"US work authorization",status:"unknown",note:"Not stated"}],musts:[{req:"SQL",status:"meets",proof:"Built SQL dashboards"},{req:"Vendor mgmt",status:"meets",proof:"Ran vendors"},{req:"Roadmaps",status:"unclear",proof:"Reword the planning bullet"}],gaps:[{gap:"Vendor mgmt",fix:"Name it."},{gap:"Scale",fix:"Say team size."}],next:"Apply on their site."};
  if (p.includes('{"question"')) return {question:"Q"+window.__calls.length+": Tell me about a hard tradeoff?",kind:"story"};
  if (p.includes('"landing"')) { const fu = !p.includes("Follow-up just asked"); return {landing:"Lands ok.",checks:{situation:{ok:true,note:"clear"},action:{ok:false,note:"we not I"},result:{ok:true,note:"has number"}},drift:"",tighter:"I did X [confirm: Y].",next_question:fu?"Follow-up: why?":"Main next?",next_is_followup:fu}; }
  if (p.includes('"strongest"')) return {strongest:"Answer 1",rework:"Answer 2",missing:"A conflict story"};
  if (p.includes('"coach"')) return {coach:{worked:"Clear number.",change:"Add a reason.",tighter:"I am asking for $155,000 because [confirm: reason]."},recruiter:"That is the top of the band."};
  if (p.includes('{"recruiter":""}')) return {recruiter:"Hi! Thanks for joining. Questions on the offer?"};
  if (p.includes('"script"')) return {script:"Thanks.\\nI am asking for $155,000.",need_time:"Can I get back to you by Friday?"};
  throw {code:"invalid_json"};
}
const sample = async () => ({ text: "x" });
sample.json = (p, o = {}) => new Promise((res, rej) => {
  window.__calls.push(p);
  if (O.failFirst && window.__calls.length === 1) return setTimeout(() => rej({ code: O.failFirst }), O.delay);
  if (O.hang) { o.signal?.addEventListener("abort", () => rej({ code: "cancelled" })); return; }
  const t = setTimeout(() => { try { res(canned(p)); } catch (e) { rej(e); } }, O.delay);
  o.signal?.addEventListener("abort", () => { clearTimeout(t); rej({ code: "cancelled" }); });
});
window.claude = { use: async (n) => O.visitor ? null : n === "sample" ? sample : n === "dictation" ? mic : n === "tts" ? tts : null };
})();`;
