"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Sticky bottom nav on phones — the one thing every top mobile app has. Fixed
// five destinations, thumb-reachable, current section highlighted. Hidden on
// desktop where the top nav already carries the same links.
const ITEMS = [
  ["/", "Board", "🎯"],
  ["/games", "Games", "🌍"],
  ["/record", "Record", "📊"],
  ["/method", "Method", "📐"],
  ["/dashboard", "You", "👤"],
];

export default function BottomNav() {
  const path = usePathname() || "/";
  return (
    <nav className="bottomnav" aria-label="Primary">
      {ITEMS.map(([href, label, icon]) => {
        const on = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link key={href} href={href} className={"bottomnav-item" + (on ? " on" : "")}>
            <span className="bottomnav-icon">{icon}</span>
            <span className="bottomnav-label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
