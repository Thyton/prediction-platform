"use client";
import { useEffect, useState } from "react";

// Every app where people trade these games. Kalshi and Polymarket open the
// exact market. Robinhood, Webull and Coinbase list Kalshi's markets in their
// own apps; DraftKings, FanDuel and OG run their own. Those open the app's
// prediction hub with the matchup copied, ready to paste into its search.
export const APPS = [
  { key: "kx", name: "Kalshi", exact: true, c: "#2bd4a4" },
  { key: "pm", name: "Polymarket", exact: true, c: "#4c82fb" },
  { key: "rh", name: "Robinhood", url: "https://robinhood.com/us/en/prediction-markets/", c: "#c6f135", kalshi: true },
  { key: "wb", name: "Webull", url: "https://www.webull.com/trading-investing/sports-prediction-markets", c: "#3d7bff", kalshi: true },
  { key: "cb", name: "Coinbase", url: "https://www.coinbase.com/predictions", c: "#2f6bff", kalshi: true },
  { key: "dk", name: "DraftKings", url: "https://predictions.draftkings.com", c: "#61d33f" },
  { key: "fd", name: "FanDuel", url: "https://www.fanduel.com/predicts", c: "#1ea0ff" },
  { key: "og", name: "OG", url: "https://og.com", c: "#e8e8e8" },
];
const BY = Object.fromEntries(APPS.map((a) => [a.key, a]));
const KEY = "tl_app";
const cents = (p) => (p == null ? "" : `${Math.round(p * 100)}¢`);

export function useMyApp() {
  const [app, setApp] = useState(null);
  useEffect(() => {
    const read = () => { try { setApp(localStorage.getItem(KEY) || null); } catch {} };
    read();
    window.addEventListener("tl-app", read);
    return () => window.removeEventListener("tl-app", read);
  }, []);
  const save = (k) => {
    try { localStorage.setItem(KEY, k); } catch {}
    window.dispatchEvent(new Event("tl-app"));
  };
  return [app, save];
}

function toast(text) {
  const el = document.createElement("div");
  el.className = "app-toast";
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// open an app: the exact market where we have it, otherwise the app's hub
// with the matchup on the clipboard
export function openApp(a, venues, match) {
  const exact = (venues || []).find((v) => v.key === a.key);
  if (exact) { window.open(exact.url, "_blank", "noopener"); return; }
  try { navigator.clipboard?.writeText(match); } catch {}
  toast(`“${match}” copied. Paste it in ${a.name}'s search.`);
  window.open(a.url, "_blank", "noopener");
}

/** One button: trade this call in the member's own app. */
export function TradeButton({ venues = [], match, side }) {
  const [mine] = useMyApp();
  const a = (mine && BY[mine]) || BY[venues[0]?.key] || null;
  if (!a) return null;
  const exact = venues.find((v) => v.key === a.key);
  const price = exact?.price ?? (a.kalshi ? venues.find((v) => v.key === "kx")?.price : null);
  return (
    <button type="button" className="rc-trade" style={{ "--c": a.c }} onClick={(e) => { e.preventDefault(); openApp(a, venues, match); }}
      aria-label={`Trade ${side || match} on ${a.name}`}>
      <i /><span className="rc-vn">{a.name} </span>{price != null ? cents(price) : "Open"}
    </button>
  );
}

/** Every app, with the member's pick first. Used on the game page. */
export function AppsRow({ venues = [], match }) {
  const [mine, save] = useMyApp();
  const list = [...APPS].filter((a) => !a.exact).sort((x, y) => (x.key === mine ? -1 : y.key === mine ? 1 : 0));
  return (
    <div className="apps-row">
      <span className="apps-h">Also in your app</span>
      <div className="apps-chips">
        {list.map((a) => (
          <button key={a.key} type="button" className={"app-chip" + (a.key === mine ? " on" : "")} style={{ "--c": a.c }}
            onClick={() => { save(a.key); openApp(a, venues, match); }}>
            <i />{a.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Pick the app every Trade button opens. On the account page. */
export function AppChooser() {
  const [mine, save] = useMyApp();
  return (
    <div className="app-choose">
      {APPS.map((a) => (
        <button key={a.key} type="button" className={"app-chip" + (a.key === mine ? " on" : "")} style={{ "--c": a.c }} onClick={() => save(a.key)} aria-pressed={a.key === mine}>
          <i />{a.name}
        </button>
      ))}
    </div>
  );
}
