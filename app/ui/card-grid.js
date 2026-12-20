"use client";
import { useMemo, useState } from "react";
import { AnyCard } from "./cards";
import { CATEGORY_LABEL } from "../../lib/labels";

// The card grid: cards arrive as plain data and render here a page at a time,
// so a phone only draws what it shows. `proEvery` drops an upgrade card into
// the grid every so many cards. With `chips`, a row of topic pills filters it
// (Picks, Live, then the leagues and topics with the most cards).

const topic = (c) => (c.kind === "event" ? CATEGORY_LABEL[c.category] || c.category : c.league);

export default function CardGrid({ cards, page = 24, empty = "Nothing here right now.", proEvery = 0, chips = false }) {
  const [n, setN] = useState(page);
  const [tab, setTab] = useState("all");

  const tabs = useMemo(() => {
    if (!chips) return [];
    const counts = new Map();
    for (const c of cards) {
      const t = topic(c);
      if (t) counts.set(t, (counts.get(t) || 0) + 1);
    }
    const out = [["all", "All"]];
    if (cards.some((c) => c.kind === "pick")) out.push(["picks", "Picks"]);
    if (cards.some((c) => c.state === "in")) out.push(["live", "Live"]);
    for (const [t] of [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) out.push([t, t]);
    return out;
  }, [cards, chips]);

  const shown = tab === "all" ? cards
    : tab === "picks" ? cards.filter((c) => c.kind === "pick")
      : tab === "live" ? cards.filter((c) => c.state === "in")
        : cards.filter((c) => topic(c) === tab);

  const list = [];
  shown.slice(0, n).forEach((c, i) => {
    list.push(c);
    if (proEvery && (i + 1) % proEvery === 0 && i + 1 < Math.min(n, shown.length)) list.push({ kind: "pro", id: "pro-" + i });
  });
  return (
    <>
      {chips && tabs.length > 2 && (
        <div className="chips" role="tablist" aria-label="Filter forecasts">
          {tabs.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "on" : ""} onClick={() => { setTab(key); setN(page); }}>
              {key === "live" && <i className="live-dot" />}{label}
            </button>
          ))}
        </div>
      )}
      <div className="grid">
        {shown.length ? list.map((c) => <AnyCard key={c.id} c={c} />) : <div className="grid-empty">{empty}</div>}
      </div>
      {shown.length > n && (
        <div className="more"><button className="btn btn-ghost" onClick={() => setN(n + page)}>Show more</button></div>
      )}
    </>
  );
}
