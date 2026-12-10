// Run after node mini-apps/build.mjs, from any folder where require("playwright") works.
const { chromium } = require('playwright');
const path = require('path');
const D = '/home/user/career-compass-mcp/mini-apps/dist/';
const mock = (mode) => `
window.__calls=[];
window.claude={use:async(n)=>{ if(${mode==='visitor'}) return null; if(n!=='sample') return null;
 const f=async()=>({text:'x'});
 f.json=async(p,o)=>{ window.__calls.push(p); await new Promise(r=>setTimeout(r,150));
  if(p.includes('fit check')) return {role:'Product Ops Lead',company:'Acme <b>Co</b>',verdict:'strong',why:'Clears every knockout and meets most must-haves.',knockouts:[{req:'US work authorization',status:'unknown',note:'Not stated'}],musts:[{req:'SQL',status:'meets',proof:'“Built SQL dashboards”'},{req:'Vendor mgmt',status:'doesn\\'t meet',proof:''},{req:'Roadmaps',status:'unclear',proof:'Reword the planning bullet'}],gaps:[{gap:'Vendor mgmt',fix:'Name the vendor work you did.'},{gap:'Scale',fix:'Say team size.'}],next:'Apply on their site.'};
  if(p.includes('Reply with only JSON: {"question"')) return {question:'Q'+(window.__calls.length)+': Tell me about a hard tradeoff?',kind:'story'};
  if(p.includes('"landing"')) { const fu=!p.includes('Follow-up just asked'); return {landing:'Lands ok.',checks:{situation:{ok:true,note:'clear'},action:{ok:false,note:'we not I'},result:{ok:true,note:'has number'}},drift:'',tighter:'I did X [confirm: Y].',next_question:fu?'Follow-up: why?':'Main next?',next_is_followup:fu}; }
  if(p.includes('"strongest"')) return {strongest:'Answer 1',rework:'Answer 2',missing:'A conflict story'};
  if(p.includes('{"recruiter":""}') && !p.includes('coach')) return {recruiter:'Hi! Thanks for joining. Questions on the offer?'};
  if(p.includes('"coach"')) return {coach:{worked:'Clear number.',change:'Add a reason.',tighter:'I am asking for $155,000 because [confirm: reason].'},recruiter:'That is the top of the band.'};
  if(p.includes('"script"')) return {script:'Thanks...\\nI am asking for $155,000.',need_time:'Can I get back to you by Friday?'};
  throw {code:'invalid_json'}; };
 return f; }};`;
(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function page(name, w, theme, mode='owner') {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    p.on('console', m => { if (m.type()==='error' && !/fonts|ERR_/.test(m.text())) errs.push(name+' console: '+m.text()); });
    await p.addInitScript(mock(mode));
    await p.goto('file://' + D + name + '/index.html');
    await p.waitForTimeout(400);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (ov > 0) errs.push(`${name} ${w} overflow ${ov}`);
    return p;
  }
  for (const n of ['fit','interview','offer']) for (const w of [1280, 720, 390]) for (const t of ['light','dark']) {
    const p = await page(n, w, t); await p.screenshot({ path: `${n}-${w}-${t}.png`, fullPage: w===390 }); await p.context().close();
  }
  // fit flow
  let p = await page('fit', 1280, 'light');
  await p.fill('#resume', 'R'.repeat(200)); await p.fill('#posting', 'P'.repeat(200)); await p.click('#goBtn');
  await p.waitForSelector('#copyBtn'); const txt = await p.textContent('#out');
  if (!txt.includes('Meets 1 of 3 must-haves, 1 unclear')) errs.push('fit counts wrong: ' + txt.slice(0,300));
  if (!(await p.innerHTML('#out')).includes('Acme &lt;b&gt;Co')) errs.push('fit not escaped');
  await p.waitForTimeout(1300); await p.screenshot({ path: 'fit-result.png' }); await p.context().close();
  // fit url catch
  p = await page('fit', 1280, 'light'); await p.fill('#resume', 'R'.repeat(200)); await p.fill('#posting', 'https://x.com/jobs/1'); await p.click('#goBtn');
  if (!(await p.textContent('#notice')).includes("That's a link")) errs.push('url not caught'); await p.context().close();
  // visitor
  p = await page('fit', 1280, 'light', 'visitor'); await p.waitForTimeout(300);
  if (!(await p.textContent('#notice')).includes('Make your own')) errs.push('visitor notice missing'); await p.screenshot({ path: 'fit-visitor.png' }); await p.context().close();
  // interview flow
  p = await page('interview', 1280, 'light');
  await p.fill('#role', 'PM'); await p.click('#startBtn'); await p.waitForSelector('#answer');
  for (let i = 0; i < 12; i++) {
    if (await p.$('#copyBtn')) break;
    await p.fill('#answer', 'My answer ' + i); await p.click('#sendBtn');
    await p.waitForFunction(() => document.querySelector('#answer:not([disabled])') || document.querySelector('#copyBtn'));
    if (i === 0) await p.screenshot({ path: 'int-live.png' });
  }
  const calls = await p.evaluate(() => window.__calls.length);
  if (!(await p.$('#copyBtn'))) errs.push('interview never wrapped');
  await p.screenshot({ path: 'int-wrap.png' }); console.log('interview calls', calls, 'log items', await p.$$eval('#log details', d => d.length)); await p.context().close();
  // offer flow
  p = await page('offer', 1280, 'light');
  await p.fill('#offer', 'Base 140k'); await p.fill('#base', '140000'); await p.fill('#ask', '155000'); await p.click('#setup button.go');
  await p.waitForSelector('#reply'); await p.screenshot({ path: 'offer-live0.png' });
  for (let i = 0; i < 4; i++) { await p.fill('#reply', 'line ' + i); await p.click('#ansForm button.go'); await p.waitForFunction(() => document.querySelector('#reply:not([disabled])') || document.querySelector('#copyBtn')); if (i===0) await p.screenshot({ path: 'offer-live.png' }); }
  if (!(await p.$('#copyBtn'))) errs.push('offer never finished');
  await p.screenshot({ path: 'offer-final.png' }); await p.context().close();
  await b.close();
  console.log(errs.length ? errs.join('\n') : 'ALL OK');
})();
