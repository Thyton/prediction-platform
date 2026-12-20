"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crest, pct } from "./cards";
import { LocalTime } from "./client";

// The swipe deck: one game at a time. Swipe right (or tap the check) to go
// with TipLab AI, left (or the cross) to go against it, star to watch it.
// Every call earns points and keeps the daily streak; calls are graded like the
// AI's. Members' calls are saved to their account, guests' on this device.
// Points are for calls in the free game only, never for trading.

const GUEST_KEY = "tl_play_v1";
const GOAL = 5;
const FLY = 260;

function levelFor(xp, levels) {
  let i = 0;
  while (i + 1 < levels.length && xp >= levels[i + 1][0]) i++;
  const floor = levels[i][0];
  const next = levels[i + 1]?.[0] ?? null;
  return { n: i + 1, name: levels[i][1], next, progress: next ? (xp - floor) / (next - floor) : 1 };
}

const today = () => new Date().toISOString().slice(0, 10);
const cents = (p) => (p == null ? "–" : `${Math.round(p * 100)}¢`);

function Spark({ series, up }) {
  if (!series || series.length < 2) return null;
  const W = 300, H = 54;
  const ps = series.map((s) => s.p);
  const lo = Math.min(...ps) - 0.02, hi = Math.max(...ps) + 0.02;
  const t0 = new Date(series[0].t).getTime(), t1 = new Date(series[series.length - 1].t).getTime() || t0 + 1;
  const x = (t) => ((new Date(t).getTime() - t0) / Math.max(1, t1 - t0)) * W;
  const y = (p) => H - 4 - ((p - lo) / Math.max(0.01, hi - lo)) * (H - 8);
  let d = `M0 ${y(series[0].p).toFixed(1)}`;
  for (let i = 1; i < series.length; i++) d += ` H${x(series[i].t).toFixed(1)} V${y(series[i].p).toFixed(1)}`;
  d += ` H${W}`;
  return (
    <svg className={"dk-spark" + (up ? " up" : " down")} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const Flame = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2.4 1.2-4 2.4-5.2.2 1.7 1 2.8 2.1 3.3C11 8.5 11.3 5.2 12 2z" /></svg>
);
const IcoX = () => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const IcoCheck = () => <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>;
const IcoStar = ({ on }) => <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>;

function GameFace({ c, first }) {
  const teams = c.rows;
  const ai = c.rows.find((r) => r.key === c.aiKey) || c.rows[0];
  const s = c.series;
  const up = s && s.length > 1 ? s[s.length - 1].p >= s[0].p : true;
  const color = ai.color?.fg || "#9ba6ff";
  return (
    <>
      <div className="dk-top">
        <span>{c.league}</span><span className="sep">·</span><LocalTime iso={c.startsAt} mode="short" />
        {c.pick && <span className="st pick">{c.free ? "Free pick" : "TipLab pick"}</span>}
      </div>
      <div className="dk-teams">
        <div className={"dk-t" + (teams[0].key === c.aiKey ? " on" : "")}><Crest logo={teams[0].logo} abbr={teams[0].abbr} label={teams[0].label} color={teams[0].color} size={56} /><b>{teams[0].short}</b></div>
        <span className="dk-at">{teams[1].key === "home" ? "at" : "vs"}</span>
        <div className={"dk-t" + (teams[1].key === c.aiKey ? " on" : "")}><Crest logo={teams[1].logo} abbr={teams[1].abbr} label={teams[1].label} color={teams[1].color} size={56} /><b>{teams[1].short}</b></div>
      </div>
      <div className="dk-ai">
        <span className="dk-l">TipLab AI</span>
        <b className="dk-big" style={{ color }}>{pct(c.ai)}</b>
        <span className="dk-s">{c.aiShort} to win</span>
      </div>
      <Spark series={s} up={up} />
      <div className="dk-row">
        <span>Market <b>{pct(c.mk)}</b></span>
        {c.track && <span className="dk-tr">AI at this level: <b>{c.track.hits}/{c.track.n}</b> right</span>}
      </div>
      {c.venues?.length > 0 && (
        <div className="dk-venues">
          {c.venues.map((v) => (
            <a key={v.key} className={"vchip v-" + v.key} href={v.url} target="_blank" rel="noopener noreferrer">
              <i />{v.name} <b>{cents(v.p[c.aiKey])}</b>
            </a>
          ))}
        </div>
      )}
      <div className="dk-foot">
        {first ? <span className="dk-hint">Swipe right to go with the AI, left to go against</span> : <span />}
        <Link href={c.href} prefetch={false} className="dk-more">Details</Link>
      </div>
    </>
  );
}

export default function Deck({ items, signedIn, pro, stats, points, levels, title = "For you" }) {
  const [calls, setCalls] = useState({});
  const [seen, setSeen] = useState(() => new Set());
  const [watch, setWatch] = useState({});
  const [xp, setXp] = useState(stats?.xp || 0);
  const [streak, setStreak] = useState(stats?.streak || 0);
  const [todayN, setTodayN] = useState(stats?.today || 0);
  const [pos, setPos] = useState(0);
  const [drag, setDrag] = useState(0);
  const [fly, setFly] = useState(0);
  const [toast, setToast] = useState(null);
  const start = useRef(null);
  const tid = useRef(null);

  // guests: today's calls and points live on this device
  useEffect(() => {
    if (signedIn) return;
    try {
      const saved = JSON.parse(window.localStorage.getItem(GUEST_KEY) || "{}");
      setCalls(saved.calls || {});
      setSeen(new Set(Object.keys(saved.calls || {})));
      setPos(0);
      setXp(saved.xp || 0);
      setTodayN(saved.day === today() ? saved.n || 0 : 0);
      setStreak(saved.streak || 0);
    } catch { /* storage blocked */ }
  }, [signedIn]);

  // the deck: games not yet called, with an upgrade card and a sign-up card mixed in
  const deck = useMemo(() => {
    const games = items.filter((c) => !seen.has(c.id));
    const out = [];
    games.forEach((c, i) => {
      out.push({ type: "game", c, id: c.id });
      if (!signedIn && i === 3) out.push({ type: "signup", id: "signup" });
      if (!pro && i === 6) out.push({ type: "pro", id: "pro" });
    });
    out.push({ type: "end", id: "end" });
    return out;
  }, [items, signedIn, pro, seen]);

  const card = deck[Math.min(pos, deck.length - 1)];
  const lv = useMemo(() => levelFor(xp, levels), [xp, levels]);

  const flash = (t) => {
    setToast(t);
    clearTimeout(tid.current);
    tid.current = setTimeout(() => setToast(null), 1300);
  };

  const save = useCallback(async (c, side) => {
    if (!signedIn) {
      try {
        const saved = JSON.parse(window.localStorage.getItem(GUEST_KEY) || "{}");
        const sameDay = saved.day === today();
        const yday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
        const n = (sameDay ? saved.n || 0 : 0) + 1;
        const st = sameDay ? saved.streak || 1 : saved.day === yday ? (saved.streak || 0) + 1 : 1;
        const next = { calls: { ...(saved.calls || {}), [c.id]: side }, xp: (saved.xp || 0) + points.call, day: today(), n, streak: st };
        window.localStorage.setItem(GUEST_KEY, JSON.stringify(next));
        setStreak(st);
      } catch { /* ignore */ }
      return;
    }
    try {
      const r = await fetch("/api/pickem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gameId: c.id, side }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        if (typeof j.xp === "number") setXp(j.xp);
        if (typeof j.streak === "number") setStreak(j.streak);
      }
    } catch { /* the call still counts on screen */ }
  }, [signedIn, points]);

  const decide = useCallback((dir) => {
    if (!card || card.type === "end" || fly) return;
    setFly(dir);
    setTimeout(() => {
      if (card.type === "game") {
        const c = card.c;
        const other = c.rows.find((r) => r.key !== c.aiKey)?.key;
        const side = dir > 0 ? c.aiKey : other;
        setCalls((m) => ({ ...m, [c.id]: side }));
        setXp((x) => x + points.call);
        setTodayN((n) => n + 1);
        flash(dir > 0 ? `+${points.call} XP · with the AI` : `+${points.call} XP · against the AI`);
        save(c, side);
      }
      setPos((p) => p + 1);
      setFly(0);
      setDrag(0);
    }, FLY);
  }, [card, fly, points, save]);

  async function toggleWatch() {
    if (!card || card.type !== "game") return;
    const id = card.c.id;
    const on = !watch[id];
    setWatch((w) => ({ ...w, [id]: on }));
    flash(on ? "Watching this game" : "Removed");
    try {
      const saved = JSON.parse(window.localStorage.getItem("tl_watch") || "{}");
      if (on) saved[id] = Date.now(); else delete saved[id];
      window.localStorage.setItem("tl_watch", JSON.stringify(saved));
    } catch { /* ignore */ }
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") decide(1);
      if (e.key === "ArrowLeft") decide(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide]);

  function down(e) {
    if (e.target.closest("a,button")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e) {
    if (!start.current) return;
    setDrag(e.clientX - start.current.x);
  }
  function up() {
    if (!start.current) return;
    start.current = null;
    if (drag > 90) decide(1);
    else if (drag < -90) decide(-1);
    else setDrag(0);
  }

  const dx = fly ? fly * 520 : drag;
  const style = { transform: `translateX(${dx}px) rotate(${dx / 22}deg)`, transition: start.current ? "none" : `transform ${FLY}ms ease-out` };
  const lean = Math.max(-1, Math.min(1, drag / 120));
  const goal = Math.min(1, todayN / GOAL);
  const nextCard = deck[pos + 1];

  return (
    <section className="dk" aria-label={title}>
      <div className="dk-hud">
        <Link href="/dashboard" className="dk-lv" prefetch={false}>
          <span className="lv-badge">{lv.n}</span>
          <span className="dk-lv-t"><b>{lv.name}</b><span className="xpbar"><i style={{ width: `${Math.round(lv.progress * 100)}%` }} /></span></span>
        </Link>
        <span className={"dk-st" + (streak ? " hot" : "")} title="Day streak"><Flame />{streak}</span>
        <span className="dk-goal" title={`${todayN} of ${GOAL} calls today`}>
          <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="g-bg" />
            <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="g-fg" strokeLinecap="round" strokeDasharray={`${(goal * 94.2).toFixed(1)} 94.2`} transform="rotate(-90 18 18)" />
          </svg>
          <b>{Math.min(todayN, GOAL)}/{GOAL}</b>
        </span>
        {toast && <span className="xp-toast" key={toast + pos}>{toast}</span>}
      </div>

      <div className="dk-stack">
        {nextCard && nextCard.type !== "end" && <div className="dk-card dk-under" aria-hidden="true" />}
        {card && (
          <div
            className={"dk-card" + (card.type !== "game" ? " dk-special " + card.type : "")}
            style={card.type === "end" ? undefined : style}
            onPointerDown={card.type === "end" ? undefined : down}
            onPointerMove={card.type === "end" ? undefined : move}
            onPointerUp={card.type === "end" ? undefined : up}
            onPointerCancel={card.type === "end" ? undefined : up}
          >
            {card.type === "game" && (
              <>
                <span className="dk-stamp yes" style={{ opacity: Math.max(0, lean) }}>WITH AI</span>
                <span className="dk-stamp no" style={{ opacity: Math.max(0, -lean) }}>AGAINST</span>
                <GameFace c={card.c} first={pos === 0} />
              </>
            )}
            {card.type === "pro" && (
              <div className="dk-promo">
                <span className="pro-tag">TipLab Pro</span>
                <h3>Today&apos;s Pro picks are locked</h3>
                <p>Get every pick the moment it locks, before the price moves.</p>
                <Link className="btn btn-block" href="/pricing">Get Pro · $9 a month</Link>
                <span className="dk-hint">Swipe to keep playing</span>
              </div>
            )}
            {card.type === "signup" && (
              <div className="dk-promo">
                <span className="pro-tag">Keep your streak</span>
                <h3>Save your points</h3>
                <p>Sign up free to keep your streak, climb the levels and get graded.</p>
                <Link className="btn btn-block" href="/start">Sign up free</Link>
                <span className="dk-hint">Swipe to keep playing</span>
              </div>
            )}
            {card.type === "end" && (
              <div className="dk-promo">
                <span className="pro-tag">All caught up</span>
                <h3>{todayN ? `${todayN} calls today` : "No more games right now"}</h3>
                <p>Results land after the games. Come back tomorrow to keep your streak.</p>
                <Link className="btn btn-block btn-ghost" href="/explore">Explore every forecast</Link>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="dk-btns">
        <button type="button" className="dk-b no" onClick={() => decide(-1)} disabled={!card || card.type === "end"} aria-label="Against the AI"><IcoX /></button>
        <button type="button" className={"dk-b star" + (card?.type === "game" && watch[card.c.id] ? " on" : "")} onClick={toggleWatch} disabled={!card || card.type !== "game"} aria-label="Watch this game"><IcoStar on={card?.type === "game" && watch[card.c.id]} /></button>
        <button type="button" className="dk-b yes" onClick={() => decide(1)} disabled={!card || card.type === "end"} aria-label="With the AI"><IcoCheck /></button>
      </div>
      <p className="dk-legal">Free game: points only. Trading on Kalshi or Polymarket is real money, 18+, where legal.</p>
    </section>
  );
}
