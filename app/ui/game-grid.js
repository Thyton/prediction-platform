"use client";
import { useMemo, useState } from "react";
import { GameCard } from "./cards";

// The sports grid: competition tabs over game cards, paged so a phone only
// renders what it shows. Cards arrive as plain data, not rendered nodes.
export default function GameGrid({ cards, page = 24 }) {
  const [tab, setTab] = useState("all");
  const [n, setN] = useState(page);
  const tabs = useMemo(() => {
    const counts = new Map();
    for (const c of cards) counts.set(c.league, (counts.get(c.league) || 0) + 1);
    const live = cards.filter((c) => c.state === "in").length;
    const picks = cards.filter((c) => c.kind === "pick").length;
    return [
      ["all", "All", cards.length],
      ...(live ? [["live", "Live", live]] : []),
      ...(picks ? [["picks", "Picks", picks]] : []),
      ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([lg, k]) => [lg, lg, k]),
    ];
  }, [cards]);
  const shown = tab === "all" ? cards
    : tab === "live" ? cards.filter((c) => c.state === "in")
      : tab === "picks" ? cards.filter((c) => c.kind === "pick")
        : cards.filter((c) => c.league === tab);
  return (
    <>
      <div className="tabbar" role="tablist" aria-label="Filter by competition">
        {tabs.map(([key, label, count]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => { setTab(key); setN(page); }}>
            {label}<span>{count}</span>
          </button>
        ))}
      </div>
      <div className="board">
        {shown.length ? shown.slice(0, n).map((c) => <GameCard key={c.id} c={c} />)
          : <div className="board-empty">No games here right now.</div>}
      </div>
      {shown.length > n && (
        <div className="board-more">
          <button className="btn btn-ghost" onClick={() => setN(n + page)}>Show more ({shown.length - n})</button>
        </div>
      )}
    </>
  );
}
