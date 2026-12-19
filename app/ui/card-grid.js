"use client";
import { useState } from "react";
import { AnyCard } from "./cards";

// The card grid: cards arrive as plain data and render here a page at a time,
// so a phone only draws what it shows. `proEvery` drops an upgrade card into
// the grid every so many cards.
export default function CardGrid({ cards, page = 24, empty = "Nothing here right now.", proEvery = 0 }) {
  const [n, setN] = useState(page);
  const list = [];
  cards.slice(0, n).forEach((c, i) => {
    list.push(c);
    if (proEvery && (i + 1) % proEvery === 0 && i + 1 < Math.min(n, cards.length)) list.push({ kind: "pro", id: "pro-" + i });
  });
  return (
    <>
      <div className="grid">
        {cards.length ? list.map((c) => <AnyCard key={c.id} c={c} />) : <div className="grid-empty">{empty}</div>}
      </div>
      {cards.length > n && (
        <div className="more"><button className="btn btn-ghost" onClick={() => setN(n + page)}>Show more</button></div>
      )}
    </>
  );
}
