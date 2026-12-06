import { getMarkets } from "../../lib/data";

// Prediction markets — the "beyond sports" section. Polymarket and Kalshi
// prices ARE the crowd's probability, so we show the consensus honestly.
// Design: one featured market up top (highest 24h volume), then category
// sections with probability bars — the % is the single number people scan,
// so it gets a real visual weight, not a chip in the corner.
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
  science: "Science",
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
    if (days < 365) return `${Math.round(days / 30)}mo`;
    return `${(days / 365).toFixed(1)}y`;
  } catch {
    return "";
  }
}

function probColor(p) {
  // heat: how decided the crowd already is
  const sure = Math.max(p, 1 - p);
  if (sure >= 0.9) return "var(--mk-hot, #d4a24a)";
  if (sure >= 0.7) return "var(--mk-warm, #4a90d4)";
  return "var(--mk-open, #57b489)";
}

function Bar({ p }) {
  const pct = Math.round(p * 100);
  const color = probColor(p);
  return (
    <div className="mk-bar" aria-hidden>
      <span className="mk-bar-yes" style={{ width: `${pct}%`, background: color }} />
      <span className="mk-bar-no" style={{ width: `${100 - pct}%` }} />
    </div>
  );
}

function Row({ m, featured }) {
  const pct = Math.round(m.yesProb * 100);
  const meta = [
    m.source === "polymarket" ? "Polymarket" : "Kalshi",
    fmtVol(m.volume24h) ? `${fmtVol(m.volume24h)} traded today` : null,
    m.endsAt ? `${fmtEnd(m.endsAt)}` : null,
  ].filter(Boolean).join(" · ");
  return (
    <a
      className={"mk-row" + (featured ? " featured" : "")}
      href={m.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <div className="mk-main">
        <span className="mk-q">{m.question}</span>
        <Bar p={m.yesProb} />
        <span className="mk-meta">{meta}</span>
      </div>
      <span className="mk-pct" style={{ color: probColor(m.yesProb) }}>{pct}%</span>
    </a>
  );
}

export default function MarketsPage() {
  const { markets = [], generatedAt } = getMarkets();
  const tagged = markets.filter((m) => m.tag);
  const grouped = {};
  for (const m of tagged) {
    (grouped[m.tag] = grouped[m.tag] || []).push(m);
  }
  // section order by total volume, so the hottest category leads
  const tags = Object.keys(grouped).sort(
    (a, b) =>
      grouped[b].reduce((s, m) => s + (m.volume24h || 0), 0) -
      grouped[a].reduce((s, m) => s + (m.volume24h || 0), 0)
  );
  const other = markets.filter((m) => !m.tag);
  const featured = tagged[0] || other[0] || null;
  const rest = (list) => list.filter((m) => m !== featured);

  return (
    <>
      <section className="hero narrow" style={{ paddingBottom: 18 }}>
        <p className="eyebrow">BEYOND SPORTS</p>
        <h1>Prediction markets</h1>
        <p className="lede">
          Where the crowd is putting its money on politics, crypto, the economy
          and world events — live consensus from Polymarket and Kalshi, ranked
          by real trading volume.
        </p>
        {generatedAt ? (
          <p className="tiny dim">Updated {new Date(generatedAt).toUTCString().slice(0, 22)}</p>
        ) : null}
      </section>
      <section>
        {!markets.length ? (
          <p className="dim">The market feed is having a bad day — check back shortly.</p>
        ) : null}

        {featured ? <Row m={featured} featured /> : null}

        {tags.map((tag) => (
          <div key={tag} className="mk-section">
            <h2>{TAG_LABEL[tag] || tag}</h2>
            <div className="mk-list">
              {rest(grouped[tag]).slice(0, 6).map((m) => (
                <Row key={m.id} m={m} />
              ))}
            </div>
          </div>
        ))}

        {rest(other).length > 0 ? (
          <div className="mk-section">
            <h2>More</h2>
            <div className="mk-list">
              {rest(other).slice(0, 8).map((m) => (
                <Row key={m.id} m={m} />
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}
