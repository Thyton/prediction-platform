import { ImageResponse } from "next/og";
import { getTeam, teamPicks } from "../../../../lib/team";
import { getLedger, SPORT_LABEL } from "../../../../lib/data";
import { OG_SIZE, C, inlineImage, frameStyle, clip } from "../../../../lib/og";

// Share card for a team page: the team, its season line, and our graded
// record on it (shown only when there is one — never padded).
export const alt = "TipLab team page — form, fixtures and every pick on them";
export const size = OG_SIZE;
export const contentType = "image/png";

const row = { display: "flex", alignItems: "center" };

async function withTimeout(promise, ms) {
  let t;
  const timer = new Promise((res) => { t = setTimeout(() => res(null), ms); });
  try {
    return await Promise.race([promise.catch(() => null), timer]);
  } finally {
    clearTimeout(t);
  }
}

export default async function Image({ params }) {
  const { sport, id } = await params;
  const team = await withTimeout(getTeam(sport, id), 4000);
  const name = team?.name || "Team page";
  const logo = team ? await inlineImage(team.logo) : null;
  const picks = team ? teamPicks(getLedger(), team.name) : [];
  const w = picks.filter((p) => p.result === "correct").length;
  const l = picks.filter((p) => p.result === "wrong").length;
  const season = team?.record ? `${team.record}${team.standing ? ` · ${team.standing}` : ""}` : team?.standing || "";

  return new ImageResponse(
    (
      <div style={frameStyle()}>
        <div style={{ ...row, gap: 20 }}>
          <div style={{ ...row, fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>
            <div style={{ display: "flex" }}>{"TIP"}</div>
            <div style={{ display: "flex", color: C.accent }}>{"LAB"}</div>
          </div>
          <div style={{ display: "flex", fontSize: 22, color: C.muted, letterSpacing: 3 }}>
            {(SPORT_LABEL[sport] || sport || "").toUpperCase()}
          </div>
        </div>

        <div style={{ ...row, gap: 36 }}>
          {logo && <img src={logo} width={170} height={170} style={{ objectFit: "contain" }} />}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", fontSize: name.length > 18 ? 60 : 76, fontWeight: 800, lineHeight: 1.05 }}>{clip(name, 26)}</div>
            {season ? <div style={{ display: "flex", fontSize: 30, color: C.muted }}>{clip(season, 60)}</div> : null}
            {w + l > 0 ? (
              <div style={{ display: "flex", fontSize: 32, color: C.accent }}>{`Our picks on them: ${w}–${l}`}</div>
            ) : null}
          </div>
        </div>

        <div style={{ display: "flex", gap: 40, fontSize: 22, color: C.dim }}>
          <div style={{ display: "flex" }}>{"Form · fixtures · roster"}</div>
          <div style={{ display: "flex" }}>{"Every pick graded in public · tiplab.io"}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
