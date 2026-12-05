import { ImageResponse } from "next/og";
import { getRecord, getBySport } from "../../../lib/data";
import { SPORT_LABEL } from "../../../lib/labels";
import { OG_SIZE, C, frameStyle } from "../../../lib/og";

// Share card for a sport hub: the competition name and our graded record in
// it — shown only when there is one, never padded.
export const alt = "TipLab sport hub — picks, record and standings";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }) {
  const { sport } = await params;
  const label = (SPORT_LABEL[sport] || sport || "").toUpperCase();
  const per = getBySport().find((x) => x.sport === sport);
  const rec = getRecord().forward;
  const line = per && per.w + per.l > 0
    ? `${label} record here: ${per.w}–${per.l}${per.p ? ` (${per.p} push)` : ""}, ${per.units >= 0 ? "+" : ""}${per.units.toFixed(2)}u`
    : `Overall: ${rec.graded ? `${rec.correct}–${rec.wrong} graded` : "no graded picks yet"}`;
  return new ImageResponse(
    (
      <div style={frameStyle()}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>
            <div style={{ display: "flex" }}>{"TIP"}</div>
            <div style={{ display: "flex", color: C.accent }}>{"LAB"}</div>
          </div>
          <div style={{ display: "flex", fontSize: 20, color: C.dim, letterSpacing: 3 }}>{label}</div>
        </div>
        <div style={{ display: "flex", fontSize: 58, fontWeight: 800, maxWidth: 900 }}>
          {`Every ${SPORT_LABEL[sport] || sport} pick, priced before kickoff.`}
        </div>
        <div style={{ display: "flex", fontSize: 26, color: C.dim }}>{line}</div>
      </div>
    ),
    { ...size }
  );
}
