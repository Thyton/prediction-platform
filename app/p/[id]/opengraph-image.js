import { ImageResponse } from "next/og";
import { getLive, getLedger, getRecord, SPORT_LABEL } from "../../../lib/data";
import { recordLine } from "../../../lib/labels";
import { OG_SIZE, C, inlineImage, frameStyle, clip } from "../../../lib/og";
import { canSeePick } from "../../../lib/access";

// Share card for one pick: the pick, the price, and — once graded — the result.
export const alt = "TipLab pick — locked before kickoff, graded in public";
export const size = OG_SIZE;
export const contentType = "image/png";

function find(id) {
  const open = (getLive().picks || []).find((p) => p.gameId === id);
  if (open) return open;
  return getLedger().find((p) => p.gameId === id) || null;
}

const row = { display: "flex", alignItems: "center" };

export default async function Image({ params }) {
  const { id } = await params;
  const p = find(decodeURIComponent(id));
  const rec = recordLine(getRecord().forward);
  const logoTag = (
    <div style={{ ...row, fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>
      <div style={{ display: "flex" }}>{"TIP"}</div>
      <div style={{ display: "flex", color: C.accent }}>{"LAB"}</div>
    </div>
  );
  if (!p) {
    return new ImageResponse(
      (<div style={frameStyle()}>{logoTag}<div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>{"Every pick graded in public."}</div><div style={{ display: "flex", fontSize: 26, color: C.dim }}>{`tiplab.io · ${rec}`}</div></div>),
      { ...size }
    );
  }
  // a pick that is still Pro-only shares as a teaser: the game, not the side
  if (!canSeePick(null, p)) {
    return new ImageResponse(
      (<div style={frameStyle()}>{logoTag}<div style={{ display: "flex", flexDirection: "column", gap: 14 }}><div style={{ display: "flex", fontSize: 30, color: C.muted }}>{clip(`${p.away} at ${p.home}`, 60)}</div><div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>{"TipLab has a pick on this game."}</div></div><div style={{ display: "flex", fontSize: 26, color: C.dim }}>{`Locked before kickoff · tiplab.io · ${rec}`}</div></div>),
      { ...size }
    );
  }
  const picked = p.side === "home" ? p.home : p.away;
  const graded = ["correct", "wrong", "push"].includes(p.result);
  const verdict = p.result === "correct" ? "WON" : p.result === "wrong" ? "LOST" : p.result === "push" ? "PUSH" : "OPEN PICK";
  const vColor = p.result === "correct" ? C.accent : p.result === "wrong" ? C.bad : C.muted;
  const logo = await inlineImage(p.side === "home" ? p.homeLogo : p.awayLogo);
  const units = graded ? `${p.profitUnits > 0 ? "+" : ""}${Number(p.profitUnits || 0).toFixed(2)}u` : null;

  return new ImageResponse(
    (
      <div style={frameStyle()}>
        <div style={{ ...row, justifyContent: "space-between" }}>
          <div style={{ ...row, gap: 20 }}>
            {logoTag}
            <div style={{ display: "flex", fontSize: 22, color: C.muted, letterSpacing: 3 }}>
              {(SPORT_LABEL[p.sport] || p.league || "").toUpperCase()}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 800, color: vColor, letterSpacing: 2 }}>
            {verdict}{units ? `  ${units}` : ""}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", fontSize: 30, color: C.muted }}>{clip(`${p.away} at ${p.home}`, 60)}</div>
          <div style={{ ...row, gap: 26 }}>
            {logo && <img src={logo} width={110} height={110} style={{ objectFit: "contain" }} />}
            <div style={{ display: "flex", fontSize: String(picked).length > 18 ? 62 : 78, fontWeight: 800, lineHeight: 1.05 }}>{clip(picked, 28)}</div>
          </div>
          <div style={{ ...row, gap: 34, fontSize: 34 }}>
            <div style={{ display: "flex" }}>{`@ ${Number(p.price).toFixed(2)}${p.modelPriced ? " model price" : ""}`}</div>
            <div style={{ display: "flex", color: C.accent }}>{`model ${(p.modelProb * 100).toFixed(0)}%`}</div>
            {graded && p.final ? <div style={{ display: "flex", color: C.muted }}>{`final ${p.final}`}</div> : null}
          </div>
        </div>

        <div style={{ ...row, justifyContent: "space-between", fontSize: 24, color: C.dim }}>
          <div style={{ display: "flex" }}>{"Locked before kickoff · tiplab.io"}</div>
          <div style={{ display: "flex", color: C.muted }}>{rec}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
