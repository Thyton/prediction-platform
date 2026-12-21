"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconHome, IconGames, IconWorld, IconRecord, IconYou, IconPlay, IconLive } from "./kit";
import { trackEvent } from "./pixels";
import { CAT_ICONS, CAT_COLORS } from "./caticons";

// ── header: search and the category row ──
// One row of categories under the top bar, like Polymarket and Kalshi. Each
// is a plain link, so every view has its own address and can be shared.
export const CATS = [
  ["/", "For you", "foryou"],
  ["/live", "Live", "live"],
  ["/?c=picks", "Picks", "picks"],
  ["/parlays", "Parlays", "parlays"],
  null,
  ["/games?s=nfl", "NFL", "nfl"],
  ["/games?s=nba", "NBA", "nba"],
  ["/games?s=college", "College", "college"],
  ["/games?s=nhl", "NHL", "nhl"],
  ["/games?s=soccer", "Soccer", "soccer"],
  ["/games?s=esports", "Esports", "esports"],
  ["/markets", "World", "world"],
  null,
  ["/record", "Record", "record"],
];

// how many games are in play right now, for the red badge on Live
function useLiveCount() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    const KEY = "tl_live_n";
    try {
      const c = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (c && Date.now() - c.at < 60e3) { setN(c.n); return; }
    } catch {}
    fetch("/api/scores", { cache: "no-store" }).then((r) => r.json()).then((d) => {
      const k = (d.games || []).filter((g) => g.state === "in").length;
      if (live) setN(k);
      try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), n: k })); } catch {}
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  return n;
}

export function CatNav() {
  const path = usePathname() || "/";
  const params = useSearchParams();
  const liveN = useLiveCount();
  const isOn = (href) => {
    const [p, query = ""] = href.split("?");
    if (p !== path) return false;
    if (!query && p !== "/") return true;
    const want = new URLSearchParams(query);
    const have = params || new URLSearchParams();
    for (const k of ["c", "l", "s"]) if ((want.get(k) || "") !== (have.get(k) || "")) return false;
    return true;
  };
  return (
    <nav className="catnav" aria-label="Categories">
      {CATS.map((it, i) => {
        if (it === null) return <span key={"s" + i} className="catnav-sep" aria-hidden="true" />;
        const [href, label, icon] = it;
        const color = CAT_COLORS[icon];
        const Ic = CAT_ICONS[icon];
        const on = isOn(href);
        return (
          <Link key={href} href={href} className={on ? "on" : ""} aria-current={on ? "page" : undefined} style={{ "--c": color }}>
            <span className={"cat-ic" + (icon === "live" && liveN ? " pulse" : "")}><Ic /></span>
            <span>{label}</span>
            {icon === "live" && liveN > 0 && <b className="cat-n">{liveN}</b>}
          </Link>
        );
      })}
    </nav>
  );
}

export function SearchBox() {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <form className="search" action="/search" role="search">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <input ref={ref} name="q" type="search" placeholder="Search" aria-label="Search teams, leagues and questions" autoComplete="off" />
      <kbd>/</kbd>
    </form>
  );
}

// ── from app/bottom-nav.js ──
// Phone tab bar: five fixed destinations, thumb-reachable, current one marked.
// Hidden on wide screens, where the top bar carries the same links.
const ITEMS = [
  ["/", "For you", IconPlay],
  ["/live", "Live", IconLive],
  ["/explore", "Explore", IconGames],
  ["/markets", "World", IconWorld],
  ["/dashboard", "You", IconYou],
];

export function BottomNav() {
  const path = usePathname() || "/";
  return (
    <nav className="bottomnav" aria-label="Primary">
      {ITEMS.map(([href, label, Icon]) => {
        const on = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link key={href} href={href} className={"bottomnav-item" + (on ? " on" : "")} aria-current={on ? "page" : undefined}>
            <span className="bottomnav-icon"><Icon /></span>
            <span className="bottomnav-label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

// ── the board ──
// Topic tabs over a grid of cards. The cards are rendered on the server and
// handed in whole; this only decides which show, and how many.
export function Board({ items, cats, empty, page = 24, sticky = true }) {
  const [cat, setCat] = useState(cats[0]?.[0] || "all");
  const [n, setN] = useState(page);
  const shown = cat === "all" ? items : items.filter((i) => i.cat === cat || (i.also || []).includes(cat));
  return (
    <>
      <div className={sticky ? "tabbar" : "tabbar flat"} role="tablist" aria-label="Filter by topic">
        {cats.map(([key, label, count]) => (
          <button key={key} role="tab" aria-selected={cat === key} onClick={() => { setCat(key); setN(page); }}>
            {label}{count != null && <span>{count}</span>}
          </button>
        ))}
      </div>
      <div className="board">
        {shown.length ? shown.slice(0, n).map((i) => <div key={i.key} style={{ display: "contents" }}>{i.node}</div>)
          : <div className="board-empty">{empty?.[cat] || empty?.all || "Nothing here right now."}</div>}
      </div>
      {shown.length > n && (
        <div className="board-more">
          <button className="btn btn-ghost" onClick={() => setN(n + page)}>Show more ({shown.length - n})</button>
        </div>
      )}
    </>
  );
}

// ── from app/ui/local-time.js ──
// Times in the reader's own clock. The server cannot know the time zone, so
// the first paint says UTC out loud; the moment the page is live it switches
// to local time. `suppressHydrationWarning` is safe: only the text changes.
const OPTS = {
  datetime: { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
  date: { day: "numeric", month: "short" },
  time: { hour: "2-digit", minute: "2-digit" },
};

function fmt(iso, mode, timeZone) {
  const d = new Date(iso || "");
  if (Number.isNaN(d.getTime())) return "";
  let opts = OPTS[mode];
  if (mode === "short") {
    // this week: "Sat 01:00"; further out or past: "19 Dec"
    const days = (d.getTime() - Date.now()) / 864e5;
    opts = days > -0.5 && days < 6 ? { weekday: "short", hour: "2-digit", minute: "2-digit" } : OPTS.date;
  }
  return d.toLocaleString("en-GB", { ...opts, ...(timeZone ? { timeZone } : {}) });
}

export function LocalTime({ iso, mode = "datetime" }) {
  const utc = fmt(iso, mode, "UTC");
  const [txt, setTxt] = useState(utc ? (mode === "date" || mode === "short" ? utc : `${utc} UTC`) : "");
  useEffect(() => {
    const local = fmt(iso, mode);
    if (local) setTxt(local);
  }, [iso, mode]);
  if (!txt) return null;
  return <time dateTime={iso} suppressHydrationWarning>{txt}</time>;
}

// ── from app/ui/attribution.js ──
// First-touch attribution, first-party only. When a visitor arrives with
// campaign tags (?utm_source=…&utm_campaign=…) or a partner code (?ref=…),
// remember them for 30 days so a later sign-up can be credited to the ad,
// post or creator that brought them. No click ids, nothing sent to a third
// party; the sign-up route reads this cookie once and stores the labels.
const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"];
const clean = (v) => String(v || "").replace(/[^\w .:/-]/g, "").slice(0, 80);

// Once signed in, hand the labels to the account (and count a fresh sign-up as
// a conversion for any ad pixel the visitor allowed). Stops after one answer.
function creditOnce() {
  try {
    if (window.localStorage.getItem("tl_src_done") === "1") return;
  } catch {
    return;
  }
  fetch("/api/attribution", { method: "POST" })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (!j || !j.done) return;
      try { window.localStorage.setItem("tl_src_done", "1"); } catch { /* private mode */ }
      if (j.isNew) trackEvent("signup");
    })
    .catch(() => {});
}

export function Attribution() {
  const path = usePathname();
  const prev = useRef(null);
  // leaving the sign-in page means an account may have just been created
  useEffect(() => {
    if (prev.current === "/login" && path !== "/login") creditOnce();
    prev.current = path;
  }, [path]);
  useEffect(() => {
    try {
      const NAME = "tl_src";
      if (document.cookie.split("; ").some((c) => c.split("=")[0] === NAME)) {
        creditOnce();
        return;
      }
      const q = new URLSearchParams(window.location.search);
      const out = {};
      for (const k of KEYS) {
        const v = clean(q.get(k));
        if (v) out[k.replace("utm_", "")] = v;
      }
      if (!Object.keys(out).length) {
        // an untagged first visit still says where it came from
        let host = "";
        try { host = document.referrer ? new URL(document.referrer).hostname : ""; } catch { host = ""; }
        if (!host || host === window.location.hostname) return;
        out.source = clean(host);
        out.medium = "referral";
      }
      out.landing = clean(window.location.pathname);
      out.at = new Date().toISOString().slice(0, 10);
      const value = encodeURIComponent(JSON.stringify(out));
      const days30 = 60 * 60 * 24 * 30;
      document.cookie = [NAME, value].join("=") + "; path=/; samesite=lax; max-age=" + days30;
    } catch {
      /* attribution is a nice-to-have: never break the page for it */
    }
  }, []);
  return null;
}
