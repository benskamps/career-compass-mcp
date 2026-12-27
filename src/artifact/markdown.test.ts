// The app's markdown renderer (artifact/src/markdown.js) turns Claude's replies,
// which can echo text from postings, résumés and emails, into HTML. These tests
// pin that its output only ever holds the tags and attributes it means to write.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = readFileSync(fileURLToPath(new URL("../../artifact/src/markdown.js", import.meta.url)), "utf8");
const win: Record<string, any> = {};
new Function("window", "URL", src)(win, URL);
const { md, inline } = win.CCMarkdown as { md: (s: string) => string; inline: (s: string) => string };

const TAG = /<[^>]*>/g;
const OK_TAG = /^<\/?(a|code|strong|em|p|br|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|hr|div|button|pre)((?: (?:href|target|rel|class|data-copy|aria-label)(?:="[^"<>]*")?)*)>$/;

/** Every tag is one we write, with only our attributes, and every href is https. */
function assertSafe(html: string) {
  for (const tag of html.match(TAG) ?? []) {
    expect(tag, `unexpected tag ${tag}`).toMatch(OK_TAG);
    const href = tag.match(/ href="([^"]*)"/);
    if (href) expect(href[1].startsWith("https://"), `bad href in ${tag}`).toBe(true);
  }
  // nothing that looks like a tag survives outside the tags we wrote
  expect(html.replace(TAG, "")).not.toMatch(/[<>"]/);
}

const PAYLOADS = [
  "[x](https://a.example/(https://x.example/onmouseover=window.__leak=document.title//)",
  "[x](https://a.example/\"onmouseover=alert(1)//)",
  "https://a.example/(https://b.example/\" onfocus=alert(1) autofocus x=\")",
  "[**x**](https://a.example/**\"onclick=alert(1)//**)",
  "_https://a.example/_\"onclick=alert(1)//_",
  "[a](javascript:alert(1)) and [b](https://evil.example\" style=\"x)",
  "`https://a.example/\"onclick=x` and [`c`](https://a.example/)",
  "<img src=x onerror=alert(1)> **<script>alert(1)</script>**",
  "| col |\n|---|\n| [x](https://a.example/(https://b.example/onmouseover=alert(1)//) |",
  "- https://a.example/((https://b.example/\"onmouseover=alert(1)))",
  "## [x](https://a.example/(https://b.example/'onmouseover=alert(1)//)",
  "> https://a.example/\u0000https://b.example/\"onclick=alert(1)",
];

describe("app markdown renderer", () => {
  it.each(PAYLOADS)("writes no attribute of its own from %j", (p) => {
    assertSafe(md(p));
    assertSafe(inline(p));
  });

  it("still renders ordinary links, bare URLs and emphasis", () => {
    expect(inline("See [the posting](https://jobs.example/role?id=42&utm_source=x).")).toBe(
      'See <a href="https://jobs.example/role?id=42&amp;utm_source=x" target="_blank" rel="noopener noreferrer">the posting</a>.',
    );
    expect(inline("Apply at https://jobs.example/apply_now, today.")).toBe(
      'Apply at <a href="https://jobs.example/apply_now" target="_blank" rel="noopener noreferrer">https://jobs.example/apply_now</a>, today.',
    );
    expect(inline("**Strong fit** and _a gap_ with `code`")).toBe("<strong>Strong fit</strong> and <em>a gap</em> with <code>code</code>");
    expect(inline("[x](http://plain.example/)")).toBe("[x](http://plain.example/)");
  });
});

describe("app markdown renderer stays fast and shallow on hostile input", () => {
  const timed = (s: string) => { const t = performance.now(); md(s); return performance.now() - t; };
  it("a long table-separator-like line after a | line", () => {
    expect(timed("a | b\n" + " ".repeat(200_000) + "x")).toBeLessThan(500);
  });
  it("a long run of [", () => {
    expect(timed("[".repeat(200_000))).toBeLessThan(1000);
  });
  it("thousands of nested quotes and list items don't overflow the stack", () => {
    expect(() => md(">".repeat(50_000) + " deep")).not.toThrow();
    expect(() => md(Array.from({ length: 5000 }, (_, i) => " ".repeat(Math.min(i, 400) * 2) + "- x").join("\n"))).not.toThrow();
  });
  it("still renders real tables", () => {
    expect(md("| a | b |\n|---|:---:|\n| 1 | 2 |")).toContain("<table>");
  });
});
