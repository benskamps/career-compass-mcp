// Builds the three Career Compass mini apps into dist/<name>/index.html (one self-contained page each).
// Usage: node mini-apps/build.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, "src", f), "utf8");
const L = JSON.parse(readFileSync(join(here, "links.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const href = (k) => esc(L[k] || "#");
const looks = join(here, "../artifact/looks/charted"); // the app's first theme: these pages share its type and mark
const MARK = readFileSync(join(looks, "brand.svg.html"), "utf8").trim().replace(/ id="needle"/, "");
const TOOLS = [
  ["fit", "Fit check", "Paste a résumé and a posting, get a verdict and the two gaps."],
  ["interview", "Mock interview", "Five questions, honest feedback, the follow-up."],
  ["offer", "Offer call", "Rehearse your counter against a recruiter's pushbacks."],
];
const top = (cur) => `<header class="top"><a class="brand" href="${href("app")}">${MARK}Career Compass</a>
<nav class="kit" aria-label="Career Compass tools">${TOOLS.map(([k, name]) => `<a href="${href(k)}"${k === cur ? ' aria-current="page"' : ""}>${name}</a>`).join("")}<a href="${href("app")}">Full app</a></nav></header>`;
// Where each tool lives in the app, so the link opens the same step there.
const STEP = { fit: ["#new", "Do this check in the app"], interview: ["#job-draft-interview", "Open this interview practice in the app"], offer: ["#job-draft-offer", "Open this rehearsal in the app"] };
const more = (cur) => `<section class="more" aria-labelledby="moreT"><div><h2 id="moreT">This tool is also part of one app</h2><p class="note" style="margin-top:8px">In Career Compass, the fit check, the résumé, the interview and the offer sit on one page for each job. It remembers your résumé if you let it, and shows what needs you today.</p><p class="toapp"><a href="${href("app")}${STEP[cur][0]}">${STEP[cur][1]}</a></p></div>
<ul>${TOOLS.filter(([k]) => k !== cur).map(([k, name, d]) => `<li><a href="${href(k)}"><b>${name}</b><span>${d}</span></a></li>`).join("")}</ul></section>`;
const FOOT = `<footer><span>Career Compass. This page saves nothing and counts nothing: what you type goes only to your own Claude.</span><a href="https://benskamps.github.io/career-compass-mcp/">About Career Compass</a></footer>`;
const HEAD = `<style>${readFileSync(join(looks, "fonts.css"), "utf8").trim()}</style>
<style>\n${src("shared.css")}</style>`;
// The truth rules exist once, in the app. These pages take that copy at build time,
// so a rule tightened there cannot be left loose here.
const appTools = readFileSync(join(here, "../artifact/src/tools.js"), "utf8");
const truthAt = appTools.indexOf("const TRUTH = `");
const truthEnd = appTools.indexOf("`;", truthAt);
if (truthAt < 0 || truthEnd < 0) throw new Error("build: the truth rules were not found in artifact/src/tools.js");
const TRUTH_LITERAL = appTools.slice(truthAt + "const TRUTH = ".length, truthEnd + 1);
const JS = src("shared.js").replace("{{TRUTH}}", () => TRUTH_LITERAL);
for (const [name, key] of [["fit", "FIT"], ["interview", "INT"], ["offer", "OFFER"]]) {
  let html = src(name + ".html");
  html = html.replace("{{HEAD}}", () => HEAD).replace(`{{TOP_${key}}}`, () => top(name)).replace(`{{MORE_${key}}}`, () => more(name)).replace("{{FOOT}}", () => FOOT).replace("{{JS}}", () => JS);
  if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error(`${name}: unfilled placeholder`);
  const out = join(here, "dist", name); mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "index.html"), html);
  for (const t of ["thumb.png", "thumb-dark.png"]) if (existsSync(join(here, "thumbs", name, t))) copyFileSync(join(here, "thumbs", name, t), join(out, t));
  console.log(name, html.length, "bytes");
}
