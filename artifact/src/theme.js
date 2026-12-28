// The theme: one app, three looks. Runs in <head>, right after the looks' styles, so the page never shows one theme and then another.
// Every look's styles are in the page (style[data-look]); only the chosen one applies, and a browser fetches no font of the others.
// A pick is kept in this browser for the next first paint, and in the person's saved data (app.js), so it follows them.
(function (root) {
  const LOOKS = { charted: "Charted", marked: "Marked up", briefing: "Briefing" }, FIRST = "charted", KEY = "cc-look", el = document.documentElement;
  const valid = (k) => typeof k === "string" && Object.hasOwn(LOOKS, k);
  const show = (k) => {
    el.dataset.look = k;
    for (const s of document.querySelectorAll("style[data-look]")) s.media = s.dataset.look.split(" ").includes(k) ? "all" : "not all";
  };
  root.CCTheme = {
    LOOKS, valid,
    now: () => el.dataset.look,
    /** Changes the page. keep: also remember it in this browser. False when there is nothing to change. */
    set(k, keep) {
      if (!valid(k)) return false;
      if (keep) try { localStorage.setItem(KEY, k); } catch { /* no storage here: it lasts for this visit */ }
      if (k === el.dataset.look) return false;
      show(k); return true;
    },
    forget() { try { localStorage.removeItem(KEY); } catch { /* no storage here */ } },
  };
  let kept = null; try { kept = localStorage.getItem(KEY); } catch { /* no storage here */ }
  show(valid(kept) ? kept : FIRST);
})(window);
