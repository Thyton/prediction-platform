"use client";
import { useMemo, useState } from "react";
import { GameCard, ProCard } from "./cards";

// The sports grid: competition chips over game cards, paged so a phone only
// renders what it shows. Cards arrive as plain data, already gated for Pro.
export default function GameGrid({ cards, page = 24, initial = "all", pro = false }) {
  const [tab, setTab] = useState(initial);
  const [n, setN] = useState(page);
  const tabs = useMemo(() => {
    const counts = new Map();
    for (const c of cards) counts.set(c.league, (counts.get(c.league) || 0) + 1);
    const live = cards.filter((c) => c.state === "in").length;
    const picks = cards.filter((c) => c.kind === "pick").length;
    return [
      ["all", "All"],
      ...(live ? [["live", "Live"]] : []),
      ...(picks ? [["picks", "Picks"]] : []),
      ...(counts.size > 1 ? [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([lg]) => [lg, lg]) : []),
    ];
  }, [cards]);
  const shown = tab === "all" ? cards
    : tab === "live" ? cards.filter((c) => c.state === "in")
      : tab === "picks" ? cards.filter((c) => c.kind === "pick")
        : cards.filter((c) => c.league === tab);
  const list = shown.slice(0, n);
  return (
    <>
      <div className="chips" role="tablist" aria-label="Filter by competition">
        {tabs.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "on" : ""} onClick={() => { setTab(key); setN(page); }}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid">
        {list.length ? list.flatMap((c, i) => (!pro && i === 7
          ? [<GameCard key={c.id} c={c} />, <ProCard key="pro" />]
          : [<GameCard key={c.id} c={c} />]))
          : <div className="grid-empty">No games here right now.</div>}
      </div>
      {shown.length > n && (
        <div className="more"><button className="btn btn-ghost" onClick={() => setN(n + page)}>Show more</button></div>
      )}
    </>
  );
}
