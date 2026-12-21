"use client";
import { useEffect, useState } from "react";

// "Locks in 4h 12m": time left before a game starts, ticking each minute.
export default function Countdown({ iso, prefix = "Locks in" }) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30e3);
    return () => clearInterval(t);
  }, []);
  if (now == null) return null;
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return <span>Started</span>;
  const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3);
  return <span>{prefix} {h ? `${h}h ` : ""}{m}m</span>;
}
