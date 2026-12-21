import { pct } from "./cards";
import { AppsRow } from "./apps";

// One tap from TipLab AI's number to the market: each venue's price for each
// side, next to the AI's chance, and a link that opens that exact market.
// The trade itself happens on the venue, in the member's own account.

const cents = (p) => `${Math.round(p * 100)}¢`;

export default function TradePanel({ venues, rows }) {
  if (!rows?.length) return null;
  if (!venues?.length) {
    return (
      <details className="panel trade">
        <summary className="tr-head"><h2>Trade it in your app</h2><span>Optional</span></summary>
        <AppsRow venues={[]} match={rows.filter((r) => r.key !== "draw").map((r) => r.label).join(" vs ")} />
        <p className="tr-note">Opens your app with the game copied. You confirm the trade there. Real money, 18+, where legal.</p>
      </details>
    );
  }
  return (
    <details className="panel trade">
      <summary className="tr-head"><h2>Trade it in your app</h2><span>Optional · AI vs price</span></summary>
      {venues.map((v) => (
        <div className="tr-v" key={v.key}>
          <div className="tr-name"><i className={"vdot v-" + v.key} />{v.name}</div>
          <div className={"tr-sides n" + rows.filter((r) => v.p[r.key] != null).length}>
            {rows.filter((r) => v.p[r.key] != null).map((r) => {
              const price = v.p[r.key];
              const diff = r.ai != null ? r.ai - price : null;
              const tag = diff == null ? null : diff >= 0.03 ? "value" : diff <= -0.03 ? "pricey" : "fair";
              return (
                <a key={r.key} className={"tr-s" + (tag ? " " + tag : "")} href={v.url} target="_blank" rel="noopener noreferrer">
                  <span className="tr-l">{r.key === "draw" ? "Draw" : r.short}</span>
                  <b>{cents(price)}</b>
                  {tag && <small>AI {pct(r.ai)}{tag !== "fair" ? ` (${diff > 0 ? "+" : "−"}${Math.round(Math.abs(diff) * 100)})` : ""}</small>}
                </a>
              );
            })}
          </div>
        </div>
      ))}
      <AppsRow venues={venues.map((v) => ({ key: v.key, url: v.url }))} match={rows.filter((r) => r.key !== "draw").map((r) => r.label).join(" vs ")} />
      <p className="tr-note">Opens the market in your own account. You confirm the trade there. Real money, 18+, where legal.</p>
    </details>
  );
}
