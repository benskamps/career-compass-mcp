// Finding jobs, the pure part: reading what each job service sends, folding finds together, and ranking them.
// No DOM, no network. Also loaded by artifact/test/find.test.cjs under Node.
(function (root) {
  const flat = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+#]+/g, " ").trim();

  /** Résumé text to numbered lines. Claude cites these numbers; the page looks the lines up. */
  /** A résumé pasted as one block becomes sentences, so a proof quotes the one that shows it. */
  const resumeLines = (text) => joined(text).flatMap((l) => (l.length <= 200 ? [l] : l.split(/(?<=[a-z0-9)%][.!?]) +(?=[A-Z])/).reduce((out, s) => { const last = out[out.length - 1]; if (last && last.length < 40) out[out.length - 1] = `${last} ${s}`; else out.push(s); return out; }, [])));
  function joined(text) {
    const raw = String(text || "").replace(/\r/g, "").split("\n").map((s) => s.trim()), full = raw.filter(Boolean);
    // A PDF breaks each paragraph at the page edge. Put those back together, so a cited line is a whole thought.
    const lens = full.map((l) => l.length).sort((a, b) => a - b), wide = lens[Math.floor(lens.length * 0.9)] || 0;
    if (full.length < 12 || wide < 60 || wide > 170 || lens.filter((n) => n >= wide * 0.85 && n <= wide * 1.1).length < full.length * 0.3) return full;
    const out = []; let open = false;
    for (const l of raw) {
      if (!l) { open = false; continue; }
      const starts = /^[-•●▪◦*–]\s/.test(l) || (l === l.toUpperCase() && /[A-Z]{3}/.test(l) && l.length < 50);
      const prev = out[out.length - 1];
      if (open && !starts && !(/[.!?]$/.test(prev) && /^[A-Z]/.test(l) && prev.length > wide * 1.8)) out[out.length - 1] = /[a-z0-9]-$/i.test(prev) ? prev + l : `${prev} ${l}`;
      else out.push(l);
      open = l.length >= wide * 0.85;
    }
    return out;
  }
  const numbered = (lines) => lines.map((l, i) => `${i + 1}| ${l}`).join("\n");
  const cite = (lines, nums) => [...new Set((Array.isArray(nums) ? nums : [nums]).map(Number))]
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= lines.length).map((n) => lines[n - 1]);

  /** Swap every web address for [link N], so Claude can only point at a real one, never write one. */
  function hideLinks(text, links) {
    return String(text || "").replace(/https?:\/\/[^\s<>"'\\)\]}]+/g, (u) => {
      const url = u.replace(/[.,;:!?]+$/, "");
      let i = links.indexOf(url); if (i < 0) i = links.push(url) - 1;
      return `[link ${i + 1}]` + u.slice(url.length);
    });
  }
  const linkAt = (links, n) => { const u = links[Number(n) - 1]; return u && /^https:\/\//.test(u) ? u : ""; };

  /** One line of text. A long one ends at a word, never inside it. */
  const str = (v, max = 200) => { const t = (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim(); return t.length > max ? t.slice(0, max - 1).replace(/\s+\S*$/, "") + "…" : t; };
  const digits = (s) => (String(s).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => n.replace(/,/g, "").replace(/\.0+$/, ""));

  /** Keep only openings whose title and company really are in the text Claude read. */
  function checkFound(list, source, links) {
    const hay = " " + flat(source) + " ", nums = new Set(digits(source)), kept = []; let dropped = 0;
    for (const j of Array.isArray(list) ? list : []) {
      const title = str(j?.title), company = str(j?.company, 120);
      const inText = (s) => s && hay.includes(" " + flat(s) + " ");
      if (!inText(title) || !inText(company)) { dropped++; continue; }
      const pay = str(j.pay, 80), ref = str(j.ref, 200);
      kept.push({ title, company, location: str(j.location, 100), mode: /^(remote|hybrid|on-?site)$/i.test(str(j.mode)) ? str(j.mode).toLowerCase().replace("onsite", "on-site") : "",
        pay: pay && digits(pay).every((n) => nums.has(n)) ? pay : "", posted: /^\d{4}-\d\d-\d\d$/.test(str(j.posted)) ? str(j.posted) : "",
        link: linkAt(links, j.link), ref: ref && String(source).includes(ref) ? ref : "", about: str(j.about, 600) });
    }
    return { kept, dropped };
  }

  const key = (j) => flat(j.company).replace(/ (inc|llc|ltd|corp|corporation|co)$/, "") + "|" + flat(j.title);
  /** One job listed twice under two spellings of the employer: "Junoinc" and "Juno", with the same title and the same pay. */
  const solid = (s) => flat(s).replace(/ (inc|llc|ltd|corp|corporation|co)$/, "").replace(/ /g, "");
  const twins = (a, b) => { const [x, y] = [solid(a.company), solid(b.company)].sort((p, q) => p.length - q.length); return !!a.pay && a.pay === b.pay && flat(a.title) === flat(b.title) && x.length >= 4 && (x === y || /^(inc|llc|ltd|corp|corporation|co|hq|io|ai|com)$/.test(y.startsWith(x) ? y.slice(x.length) : "")); };
  /** The later copies of jobs already in the list. */
  const repeats = (jobs) => jobs.filter((j, i) => jobs.slice(0, i).some((o) => twins(o, j)));
  /** Fold new finds into the pipeline. A role already there gains the new source, and keeps its stage. */
  function merge(existing, found, now, newId) {
    const byKey = new Map(Object.values(existing).map((j) => [key(j), j])), added = [], touched = [];
    for (const f of found) {
      const old = byKey.get(key(f)) || [...byKey.values()].find((j) => twins(j, f));
      if (old) {
        const via = [...new Set([...(old.via || []), ...f.via])];
        const next = { ...old, via, link: old.link || f.link, pay: old.pay || f.pay, ref: old.ref || f.ref, location: old.location || f.location };
        if (JSON.stringify(next) !== JSON.stringify(old)) { byKey.set(key(old), next); if (!added.some((a, i) => a.id === old.id && (added[i] = next))) { const t = touched.findIndex((x) => x.id === old.id); if (t < 0) touched.push(next); else touched[t] = next; } }
        continue;
      }
      const j = { ...f, id: newId(), stage: "found", foundAt: now }; byKey.set(key(j), j); added.push(j);
    }
    return { added, touched };
  }

  function score(j) { const n = j.needs || []; return n.length ? n.filter((x) => x.proof?.length).length / n.length : null; }
  /** Something the posting requires outright (years, a degree, a license) that the history doesn't show. */
  const missing = (j) => (j.needs || []).find((x) => x.must && !x.proof?.length)?.need || "";
  /** The most a listing says it pays in a year, or 0 when it doesn't say, is hourly, is open-ended or is only an estimate. */
  function topPay(p) {
    const t = String(p || "").replace(/401\s*\(?k\)?/gi, ""); if (/hour|\bhr\b|\/h|week|month|\bday\b|daily|estimate|\d\s*k?\s*\+|^\s*from\b|starting|at least/i.test(t)) return 0;
    const all = [...t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/gi)].map((m) => Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1)).filter((n) => n >= 20000 && n < 5e6);
    return all.length ? Math.max(...all) : 0;
  }
  /** Pay to sort by. Unlike topPay it takes "from", estimates and hourly pay (as a full year), since nothing is ruled out by it. */
  function sortPay(p) {
    const t = String(p || "").replace(/401\s*\(?k\)?/gi, ""), all = [...t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/gi)].map((m) => Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1));
    const year = all.filter((n) => n >= 20000 && n < 5e6), hour = /hour|\bhr\b|\/h/i.test(t) ? all.filter((n) => n >= 7 && n < 1000).map((n) => n * 2080) : [];
    return Math.max(0, ...(year.length ? year : hour));
  }
  /** The order the person asked for. Jobs that don't say come last, and ties keep the best match first. */
  const SORTS = { "": "Best match", pay: "Highest pay", new: "Newest" };
  const sortFor = (by, rank) => (a, b) => (by === "pay" ? sortPay(b.pay) - sortPay(a.pay) : by === "new" ? String(b.posted || "").localeCompare(String(a.posted || "")) : 0) || rank(a, b);
  const below = (j, min) => { const top = topPay(j.pay); return !!(min && top && top < Number(min)); };
  /** Strong is earned: the full posting was read, each proof was checked a second time, and nothing needs checking first. */
  function band(j, min) {
    const s = score(j); if (below(j, min)) return "low"; if (s === null) return "none";
    return s >= 0.75 && !missing(j) && !j.watch ? (j.full && j.proved ? "strong" : "promising") : s >= 0.45 ? "stretch" : "long";
  }
  /** Worth opening the full posting to find out. */
  const mayHit = (j, min) => !!(j.sure && !below(j, min) && !j.watch && !missing(j) && (score(j) ?? 0) >= 0.8);
  /** Where the work is done isn't something a history shows, so it's never counted as proof or as a gap. */
  const aboutPlace = (need) => /^(?:must |be |fully |100% |able to |candidates? )*(?:remote(?=$|[,.;]| (?:within|in|from|work|role|position|us|u s|united|only)\b)|u\.?s\.?[- ]based|resid(?:e|es|ing) (?:in|within)|live (?:in|within)|(?:based|located) (?:in|within))/i.test(String(need).trim());
  function cleanNeeds(list, lines) {
    return (Array.isArray(list) ? list : []).slice(0, 10).map((n) => ({ need: str(n?.need, 160), proof: cite(lines, n?.lines ?? []), ...(n?.must === true ? { must: true } : {}) })).filter((n) => n.need && !aboutPlace(n.need));
  }
  /** With only a title to go on, Claude's first impression orders the list. It never counts as a score. */
  const worth = (j) => score(j) ?? ({ good: 0.62, maybe: 0.3, no: 0 })[j.guess] ?? -1;
  /** Remote, hybrid or on-site, only where the listing says so. */
  const MODES = ["remote", "hybrid", "on-site"];
  function modeOf(j) {
    const say = (t) => (/hybrid/i.test(t) ? "hybrid" : /remote/i.test(t) ? "remote" : /on-?\s?site|physical|in-person/i.test(t) ? "on-site" : "");
    // The title is the employer's own words, so "(Hybrid)" there beats a job site's remote flag.
    const own = /\d\s*[- ]?days?[- ]*(?:a week |per week )?(?:on-?\s?site|in[- ]office)/i.test(j.title || "") ? "hybrid" : String(j.title || "").match(/[(\[,|–-]\s*(hybrid|on-?\s?site)\s*(?=[)\],|–-]|$)/i)?.[1] || "";
    return say(own) || say(j.mode || "") || say(j.location || "") || (/[(\[,|–-]\s*(?:100% |fully )?remote\b(?!\s+(?:sens|monitor|support))/i.test(j.title || "") ? "remote" : "");
  }
  /** False only when the listing says it's done somewhere the person didn't pick. */
  const modeFits = (j, modes) => { const m = modeOf(j); return !modes?.length || !m || modes.includes(m); };
  /** Claude's reading of the posting counts only where the posting has the words for it. */
  const MODE_WORDS = { remote: /remote|work(?:ing)? from (?:home|anywhere)|telecommut|distributed/i, hybrid: /hybrid|days? (?:a|per|each) week|in[- ]office/i, "on-site": /on-?\s?site|in[- ]office|in[- ]person|in the office/i };
  const saidMode = (m, text) => (MODES.includes(m) && MODE_WORDS[m].test(text || "") ? m : "");
  /** A city hides remote jobs listed elsewhere, so someone open to both gets one search for each. */
  const searches = (want) => { const m = want.modes || [], rest = m.filter((x) => x !== "remote"); return want.where && rest.length && rest.length < m.length ? [{ ...want, modes: rest }, { ...want, modes: ["remote"] }] : [want]; };
  /** A listing this old is usually gone. */
  const stale = (j, now) => !!j.posted && j.posted < addDays(now, -120);
  /** With a way of working asked for, a job that says it counts a little more than one that says nothing. */
  const sure = (j, modes, min) => place(j) - (modes?.length && !modeOf(j) ? 0.1 : 0) - (below(j, min) ? 1 : 0) - (j.watch ? 0.4 : 0) - (j.full && j.proved ? 0 : 0.15);
  /** A job known only by its title comes after every job that was read and is at least a stretch. */
  const place = (j) => score(j) ?? Math.min(worth(j), 0.44);
  const rankFor = (modes, min) => (a, b) => !!b.hit - !!a.hit || (band(b, min) === "strong") - (band(a, min) === "strong") || sure(b, modes, min) - sure(a, modes, min) || (b.needs?.length || 0) - (a.needs?.length || 0) || String(b.posted || b.foundAt).localeCompare(String(a.posted || a.foundAt));
  const rank = rankFor();

  /** Fill a job service's own search form from what the person asked for, using only fields it has. */
  const FIELDS = { role: ["keyword", "job_role", "search", "query", "keywords", "what", "q"], place: ["location", "where"], country: ["country_code", "country_admin_code", "country"], count: ["jobs_per_page", "limit"], pay: ["salary_min"], mode: ["workplace_types", "location_types", "work_type"], fresh: ["posted_date"], minutes: ["max_posted_minutes_ago"], skip: ["offset"] };
  const DEFAULTS = {
    Indeed: { required: ["search", "location", "country_code"], properties: { search: { type: "string" }, location: { type: "string" }, country_code: { type: "string" } } },
    Dice: { required: ["keyword"], properties: { keyword: { type: "string" }, location: { type: "string" }, jobs_per_page: { type: "integer" }, workplace_types: { type: "array" } } },
    ZipRecruiter: { properties: { job_role: { type: "string" }, location: { type: "string" }, salary_min: { type: "number" }, offset: { type: "integer" }, max_posted_minutes_ago: { type: "number" }, location_types: { type: "array", items: { enum: ["PHYSICAL", "REMOTE", "HYBRID"] } }, country_admin_code: { type: "string" } } },
  };
  const COUNTRY = { US: "United States", CA: "Canada", GB: "United Kingdom", IE: "Ireland", AU: "Australia", NZ: "New Zealand", IN: "India", DE: "Germany", FR: "France", NL: "Netherlands" };
  function jobInput(server, schema, want, role, skip) {
    const s = schema?.properties ? schema : DEFAULTS[server], p = s.properties, need = new Set(s.required || []), out = {};
    const set = (f, v) => { const k = FIELDS[f].find((x) => p[x]); if (k && v !== undefined && v !== "" && v !== null) out[k] = [].concat(p[k].type).includes("array") ? [].concat(v) : v; return k; };
    set("role", role);
    const k = FIELDS.place.find((x) => p[x]), remote = want.modes?.length === 1 && want.modes[0] === "remote";
    if (want.where && !(remote && k && !need.has(k))) set("place", remote ? "remote" : want.where); // a city would hide remote jobs listed elsewhere
    else if (k && need.has(k)) out[k] = remote ? "remote" : COUNTRY[want.country] || "United States";
    const ck = FIELDS.country.find((x) => p[x]); if (ck && (need.has(ck) || out[k])) set("country", want.country || "US");
    set("count", 15); if (want.minPay) set("pay", Math.min(want.minPay, 300000)); set("minutes", 30 * 1440); if (skip) set("skip", skip);
    const m = FIELDS.mode.find((x) => p[x]), en = m && (p[m].items?.enum || p[m].enum || (m === "workplace_types" ? ["Remote", "On-Site", "Hybrid"] : null));
    if (en && want.modes?.length) { const v = en.filter((e) => want.modes.some((w) => flat(w).replace(/ /g, "") === flat(e).replace(/ /g, "").replace("physical", "onsite"))); if (v.length) set("mode", [].concat(p[m].type).includes("array") ? v : v[0]); }
    return out;
  }
  function gmailQuery(days) {
    return `newer_than:${days}d -in:sent {from:linkedin.com from:indeed.com from:ziprecruiter.com from:dice.com from:glassdoor.com from:wellfound.com from:greenhouse.io from:lever.co from:ashbyhq.com subject:hiring subject:opening subject:recruiter subject:"job alert" subject:opportunity}`;
  }
  /** Every text block of a connector's answer, parsed where it's JSON. */
  function blocks(r) {
    const t = (r?.content || []).filter((c) => c.type === "text").map((c) => { try { return JSON.parse(c.text); } catch { return c.text; } });
    return t.length ? t : r?.payload !== undefined ? [r.payload] : r?.structuredContent ? [r.structuredContent] : [];
  }
  function mails(r, kind) {
    if (kind === "Gmail") return blocks(r).flatMap((b) => b?.threads || []).map((t) => { const m = t.messages?.[0] || {}; return { id: t.id, from: str(m.sender, 120), subject: str(m.subject), bit: str(m.snippet, 300), view: t.viewUrl || m.viewUrl || "" }; });
    return blocks(r).flatMap((b) => (Array.isArray(b) ? b : b?.value || b?.results || b?.emails || [b])).filter((m) => m && typeof m.uri === "string" && m.uri.startsWith("mail:///"))
      .map((m) => ({ id: m.uri, from: str(typeof m.sender === "string" ? m.sender : m.sender?.address || m.from, 120), at: str(m.receivedDateTime || m.received || m.date, 40), subject: str(m.subject), bit: str(m.summary || m.bodyPreview || m.preview, 300), view: m.webLink || "" }));
  }
  const MONTHS = "january february march april may june july august september october november december".split(" ");
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const ago = (days, today) => { const d = new Date(today); d.setDate(d.getDate() - days); return day(d); };
  const plain = (h) => String(h || "").replace(/<(?:br|\/p|\/li|\/h\d|\/div|\/strong)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#0?39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  const https = (u) => (/^https:\/\//.test(u || "") ? u : "");
  /** Each job service answers in its own shape. These read them as sent, with no guessing. */
  const READ = {
    Indeed(r) {
      const t = blocks(r).map((b) => (typeof b === "string" ? b : b?.result || "")).join("\n");
      return t.split(/(?=\*\*Job Title:\*\*)/).filter((x) => x.startsWith("**Job Title:**")).map((x) => {
        const g = (k) => { const v = (x.match(new RegExp(`\\*\\*${k}:\\*\\*[ \\t]*([^\\n]*)`)) || [])[1]?.trim() || ""; return v === "N/A" ? "" : v; };
        const d = g("Posted on").match(/^(\w+) (\d+), (\d{4})$/), m = d ? MONTHS.indexOf(d[1].toLowerCase()) + 1 : 0;
        return { title: str(g("Job Title")), company: str(g("Company"), 120), location: str(g("Location"), 100), mode: modeOf({ location: g("Location") }), pay: str(g("Compensation"), 80), posted: m ? `${d[3]}-${String(m).padStart(2, "0")}-${d[2].padStart(2, "0")}` : "", link: https(g("View Job URL")), ref: g("Job Id"), about: "" };
      }).filter((j) => j.title && j.company);
    },
    Dice(r) {
      return blocks(r).flatMap((b) => b?.data || []).map((j) => ({ title: str(j.title), company: str(j.companyName, 120), location: str(j.jobLocation?.displayName, 100), mode: j.isRemote ? "remote" : str(j.workplaceTypes?.[0]).toLowerCase(), pay: /\d/.test(j.salary || "") ? str(j.salary, 80) : "", posted: str(j.postedDate).slice(0, 10), link: https(j.detailsPageUrl), ref: str(j.guid), about: str(plain(j.summary), 600) })).filter((j) => j.title && j.company);
    },
    ZipRecruiter(r, today) {
      return blocks(r).flatMap((b) => b?.results || []).map((j) => {
        const a = j.salary?.min_annual, top = j.salary?.max_annual, z = a && top > a * 4 ? 0 : top, // a slipped digit, not a salary
           kind = str(j.job_type);
        return { title: str(j.title), company: str(j.company, 120), location: /not specified/i.test(j.location || "") ? "" : str(j.location, 100), mode: j.is_remote ? "remote" : (kind.match(/remote|hybrid|on-site/i) || [""])[0].toLowerCase(), pay: (a && z ? `${money(a)} to ${money(z)}` : a ? `From ${money(a)}` : z ? `Up to ${money(z)}` : "") + ((a || z) && j.salary.is_estimated ? ", an estimate" : ""), posted: Number.isFinite(j.days_ago) ? ago(j.days_ago, today || new Date()) : "", link: https(j.job_redirect_url), ref: str(j.listing_key), about: str([kind, j.benefits && "Benefits: " + j.benefits].filter(Boolean).join(". "), 300) };
      }).filter((j) => j.title && j.company);
    },
  };
  /** One service's answer as jobs, wherever in the answer the list sits. `odd` holds its words when there was no list at all. */
  function openings(server, r, today) {
    const lists = [], KEY = { Dice: "data", ZipRecruiter: "results" }[server];
    const walk = (x, d) => { if (typeof x === "string") { const i = x.indexOf("{"); if (i >= 0 && x.includes(`"${KEY}"`)) { try { walk(JSON.parse(x.slice(i, x.lastIndexOf("}") + 1)), d + 1); } catch { /* prose */ } } return; } if (!x || typeof x !== "object" || d > 6) return; if (Array.isArray(x[KEY])) { lists.push(x); return; } Object.values(x).forEach((y) => walk(y, d + 1)); };
    const first = READ[server](r, today); if (first.length || !KEY) return { jobs: first, odd: "" };
    for (const x of [r?.structuredContent, r?.payload, r?.content]) walk(x, 0);
    for (const l of lists) { const jobs = READ[server]({ payload: l }, today); if (jobs.length) return { jobs, odd: "" }; }
    const said = str(blocks(r).map((b) => (typeof b === "string" ? b : JSON.stringify(b))).join(" "), 160);
    return { jobs: [], odd: lists.length || /\b(no|0|zero) (jobs|results|matches|openings)\b/i.test(said) ? "" : said || "an empty answer" };
  }
  /** The full posting out of a details answer, or "" when it isn't the job asked for. */
  function details(server, r, job) {
    if (server === "Dice") { const b = blocks(r).find((x) => x?.description); return b ? plain(b.description) : ""; }
    const t = blocks(r).map((b) => (typeof b === "string" ? b : b?.result || "")).join("\n");
    return flat(t).includes(flat(job.title)) && flat(t).includes(flat(job.company)) ? plain(t.replace(/^\s*\*\*(?:View Job URL|Job Id):.*$/gm, "")) : "";
  }
  /** What to show for pay: the posting's own words, and never a guess at what the number covers. */
  /** "165000 - 200000" as a person would write it. The numbers stay as sent. */
  const NUM = "(?:USD|US\\$|\\$)?\\s*(\\d{2,3},\\d{3}|\\d{5,6})(?:\\.\\d+)?", YEARLY = new RegExp(`^${NUM}(?:\\s*(?:-|–|—|to)\\s*${NUM})?\\s*(?:(?:per|a|an|/)\\s*(?:year|annum|yr)|yearly|annually)?\\.?$`, "i");
  const payText = (p) => { const m = String(p).trim().match(YEARLY); if (!m) return payList(p); const [a, b] = [m[1], m[2]].map((x) => (x ? money(Number(x.replace(/,/g, ""))) : "")); return b && b !== a ? `${a} to ${b}` : a; };
  const payList = (p) => (/^[\d.,\s$–-]+$/.test(p) && /\d{5}/.test(p) ? p.replace(/\$?\s?(\d{4,})(?:\.\d+)?/g, (_, n) => money(Number(n))).replace(/\s*[–-]\s*/, " to ").trim() : p);
  const pay = (j) => payText(j.pay || "") || "No pay found yet";
  const payUnclear = (j) => /\d/.test(j.pay || "") && !/base|total|salary|ote|hour|\bhr\b|equity|bonus|commission|not stated/i.test(j.pay);
  const addDays = (iso, n) => { const [y, m, d] = iso.split("-").map(Number), t = new Date(y, m - 1, d + n); return day(t); };
  const day = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

  root.CCFindCore = { MODES, modeOf, modeFits, saidMode, searches, flat, resumeLines, numbered, cite, hideLinks, linkAt, str, checkFound, key, merge, score, band, topPay, sortPay, SORTS, sortFor, below, openings, missing, mayHit, cleanNeeds, aboutPlace, repeats, rank, rankFor, worth, stale, jobInput, gmailQuery, blocks, mails, READ, details, plain, pay, payUnclear, addDays, day };
})(typeof window === "undefined" ? globalThis : window);
