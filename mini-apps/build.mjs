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
const MARK = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 4.5 20.2 16H11.8Z" fill="var(--acc)"/><path d="M11.8 16h8.4L16 27.5Z" fill="currentColor"/><circle cx="16" cy="16" r="2" fill="var(--bg)"/></svg>`;
const TOOLS = [
  ["fit", "Fit check", "Paste a résumé and a posting, get a verdict and the two gaps."],
  ["interview", "Mock interviewer", "Five questions, honest feedback, the follow-up."],
  ["offer", "Offer call", "Rehearse your counter against a recruiter's pushbacks."],
];
const top = (cur) => `<header class="top"><a class="brand" href="${href("app")}">${MARK}Career Compass</a>
<nav class="kit" aria-label="Career Compass tools">${TOOLS.map(([k, name]) => `<a href="${href(k)}"${k === cur ? ' aria-current="page"' : ""}>${name}</a>`).join("")}</nav></header>`;
const more = (cur) => `<section class="more" aria-labelledby="moreT"><div><h2 id="moreT">When you're ready for the whole job search</h2><p class="note" style="margin-top:8px">The full Career Compass app keeps your history and board in your own account: tailored résumés and cover letters, tracking and follow-ups, interview prep, offer reviews.</p></div>
<ul>${TOOLS.filter(([k]) => k !== cur).map(([k, name, d]) => `<li><a href="${href(k)}"><b>${name}</b><span>${d}</span></a></li>`).join("")}<li><a href="${href("app")}"><b>The full Career Compass app</b><span>Everything in one place, saved to your account.</span></a></li></ul></section>`;
const FOOT = `<footer><span>Career Compass. This page saves nothing and counts nothing: what you type goes only to your own Claude. Fonts load from Google Fonts.</span><a href="https://benskamps.github.io/career-compass-mcp/">About Career Compass</a></footer>`;
const HEAD = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap">
<style>\n${src("shared.css")}</style>`;
const JS = src("shared.js");
for (const [name, key] of [["fit", "FIT"], ["interview", "INT"], ["offer", "OFFER"]]) {
  let html = src(name + ".html");
  html = html.replace("{{HEAD}}", () => HEAD).replace(`{{TOP_${key}}}`, () => top(name)).replace(`{{MORE_${key}}}`, () => more(name)).replace("{{FOOT}}", () => FOOT).replace("{{JS}}", () => JS);
  if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error(`${name}: unfilled placeholder`);
  const out = join(here, "dist", name); mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "index.html"), html);
  for (const t of ["thumb.png", "thumb-dark.png"]) if (existsSync(join(here, "thumbs", name, t))) copyFileSync(join(here, "thumbs", name, t), join(out, t));
  console.log(name, html.length, "bytes");
}
