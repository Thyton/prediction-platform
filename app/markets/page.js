import { getMarkets } from "../../lib/data";

// Prediction markets — the "beyond sports" section. Polymarket and Kalshi
// prices ARE the crowd's probability, so we show the consensus honestly
// instead of pretending to have an edge we haven't proven yet. Ranked by
// 24h volume; each row links out to the venue so a curious member can see
// the live book. Grading/resolution tracking lands once the record has
// forward picks to protect.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Prediction markets — TipLab",
  description:
    "Live consensus odds on politics, crypto, economics and world events from Polymarket and Kalshi — beyond sports.",
};

const TAG_LABEL = {
  politics: "Politics",
  crypto: "Crypto",
  economics: "Economy",
  world: "World",
  culture: "Culture",
  tech: "Tech",
  ai: "AI",
};

function fmtVol(n) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return n ? `$${Math.round(n)}` : "";
}

function fmtEnd(s) {
  try {
    const d = new Date(s);
    const days = Math.round((d - Date.now()) / 86400000);
    if (days <= 0) return "resolving soon";
    if (days < 30) return `resolves in ${days}d`;
    if (days < 365) return `resolves in ${Math.round(days / 30)}mo`;
    return `resolves in ${(days / 365).toFixed(1)}y`;
  } catch {
    return "";
  }
}

export default function MarketsPage() {
  const { markets = [], generatedAt } = getMarkets();
  const tagged = markets.filter((m) => m.tag);
  const grouped = {};
  for (const m of tagged) {
    (grouped[m.tag] = grouped[m.tag] || []).push(m);
  }
  const tags = Object.keys(grouped);
  const other = markets.filter((m) => !m.tag);

  return (
    <>
      <section className="hero narrow" style={{ paddingBottom: 18 }}>
        <p className="eyebrow">BEYOND SPORTS</p>
        <h1>Prediction markets</h1>
        <p className="lede">
          What the crowd is pricing on politics, crypto, the economy and world
          events — live consensus from Polymarket and Kalshi, ranked by real
          trading volume. The same odds the pros argue over, readable at a glance.
        </p>
        {generatedAt ? (
          <p className="tiny dim">Updated {new Date(generatedAt).toUTCString().slice(0, 22)}</p>
        ) : null}
      </section>
      <section>
        {tags.length === 0 && other.length === 0 ? (
          <p className="dim">
            The market feed is having a bad day — check back shortly.
          </p>
        ) : null}
        {tags.map((tag) => (
          <div key={tag} style={{ marginBottom: 28 }}>
            <h2 style={{ fontSize: 18, marginBottom: 10 }}>
              {TAG_LABEL[tag] || tag}
            </h2>
            <div className="marketlist">
              {grouped[tag].slice(0, 8).map((m) => (
                <a
                  key={m.id}
                  className="marketrow"
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="marketmain">
                    <span className="marketq">{m.question}</span>
                    <span className="tiny dim">
                      {m.source === "polymarket" ? "Polymarket" : "Kalshi"}
                      {fmtVol(m.volume24h) ? ` · ${fmtVol(m.volume24h)} today` : ""}
                      {m.endsAt ? ` · ${fmtEnd(m.endsAt)}` : ""}
                    </span>
                  </div>
                  <span
                    className={"marketprob " + (m.yesProb >= 0.7 ? "hot" : m.yesProb <= 0.3 ? "cold" : "")}
                  >
                    {Math.round(m.yesProb * 100)}%
                  </span>
                </a>
              ))}
            </div>
          </div>
        ))}
        {other.length > 0 ? (
          <div style={{ marginBottom: 28 }}>
            <h2 style={{ fontSize: 18, marginBottom: 10 }}>More</h2>
            <div className="marketlist">
              {other.slice(0, 10).map((m) => (
                <a
                  key={m.id}
                  className="marketrow"
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="marketmain">
                    <span className="marketq">{m.question}</span>
                    <span className="tiny dim">
                      {m.source === "polymarket" ? "Polymarket" : "Kalshi"}
                      {fmtVol(m.volume24h) ? ` · ${fmtVol(m.volume24h)} today` : ""}
                    </span>
                  </div>
                  <span className="marketprob">{Math.round(m.yesProb * 100)}%</span>
                </a>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}
