// Career Compass app: the markdown renderer for Claude's replies and the Today
// digest. Kept in its own file so tests can load it (src/artifact/markdown.test.ts).
// Everything Claude writes can echo text from a posting, a résumé or an email, so
// this is the page's main injection surface. Rules:
//   - links and code spans are pulled out into placeholders first, from the raw
//     text, so no later pass (bare URLs, emphasis) can ever run inside an <a> tag;
//   - a link is kept only if new URL() parses it as https, and its href is the
//     re-serialized URL, escaped again;
//   - all other text is escaped before emphasis is added.
window.CCMarkdown = (() => {
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function safeHref(u) {
  try { const x = new URL(u); return x.protocol === "https:" && x.hostname ? x.href : null; } catch { return null; }
}
const emph = (s) => s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>").replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,;:!?])/g, "$1<em>$2</em>");
// URL characters: no whitespace, no brackets of any kind, no quotes, backticks or
// asterisks. Underscores stay (utm_source, job_id); a bare URL can't end in one.
const URLC = "[^\\s()<>\\[\\]\"'`*\\u0000]";
const MDLINK = new RegExp(`\\[([^\\[\\]\\n\\u0000]{1,300})\\]\\((https:\\/\\/${URLC}{1,2000})\\)`, "g");
const BARE = new RegExp(`(^|[\\s(])(https:\\/\\/${URLC}*[^\\s()<>\\[\\]"'\`*_\\u0000.,;:!?])`, "g");
function inline(t) {
  const slots = [];
  const put = (html) => { slots.push(html); return `\u0000${slots.length - 1}\u0000`; };
  let s = String(t ?? "").replace(/\u0000/g, "");
  s = s.replace(/`([^`\n]+)`/g, (_, c) => put(`<code>${esc(c)}</code>`));
  // The real host and full address are added on the page by privacy.js (markLink).
  s = s.replace(MDLINK, (m, a, u) => { const h = safeHref(u); return h ? put(`<a href="${esc(h)}" target="_blank" rel="noopener noreferrer">${emph(esc(a))}</a>`) : m; });
  s = s.replace(BARE, (m, p, u) => { const h = safeHref(u); return h ? p + put(`<a href="${esc(h)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`) : m; });
  s = emph(esc(s));
  for (let n = 0; n < 3 && s.includes("\u0000"); n++) s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => slots[+i] ?? "");
  return s.replace(/\u0000/g, "");
}
// Nested quotes and lists stop nesting here (5,000 ">" used to overflow the stack).
const MAX_DEPTH = 8;
function md(src, depth = 0) {
  const out = []; const lines = String(src ?? "").replace(/\r/g, "").split("\n");
  let i = 0;
  // Split-and-test, not one regex: adjacent \s* runs backtracked quadratically on long lines.
  const isTableSep = (l) => { if (!l.includes("-")) return false; const t = l.trim().replace(/^\|/, "").replace(/\|$/, ""); return t.split("|").every((c) => /^:?-{2,}:?$/.test(c.trim())); };
  const cells = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*```/.test(l)) {
      const buf = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<div class="codebox"><button class="btn ghost small copy" data-copy aria-label="Copy this text">Copy</button><pre>${esc(buf.join("\n"))}</pre></div>`);
      continue;
    }
    if (/^\s*$/.test(l)) { i++; continue; }
    if (/^#{1,6}\s/.test(l)) { const n = Math.min(4, l.match(/^#+/)[0].length + 1); out.push(`<h${n}>${inline(l.replace(/^#+\s*/, ""))}</h${n}>`); i++; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    if (l.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(l); i += 2; const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push(`<table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
      continue;
    }
    if (/^\s*>/.test(l)) { const buf = []; while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, "")); out.push(depth < MAX_DEPTH ? `<blockquote>${md(buf.join("\n"), depth + 1)}</blockquote>` : `<blockquote><p>${buf.map(inline).join("<br>")}</p></blockquote>`); continue; }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      const ordered = /^\s*\d/.test(l); const items = [];
      while (i < lines.length && (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const m = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
        if (m && m[1].length < 2) items.push([m[3]]); else if (m) items[items.length - 1].push(lines[i].trim()); else items[items.length - 1].push(lines[i].trim());
        i++;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((it) => `<li>${inline(it[0])}${it.length > 1 ? (depth < MAX_DEPTH ? md(it.slice(1).join("\n"), depth + 1) : `<p>${it.slice(1).map(inline).join("<br>")}</p>`) : ""}</li>`).join("")}</${tag}>`);
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(```|#{1,6}\s|>|[-*+]\s|\d+[.)]\s)/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1]))) buf.push(lines[i++]);
    out.push(`<p>${buf.map(inline).join("<br>")}</p>`);
  }
  return out.join("");
}
return { esc, inline, md, safeHref };
})();
