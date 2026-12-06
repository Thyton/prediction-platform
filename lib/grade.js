// Pick grade (A/B/C) from the model's own conviction. Same mechanic as
// SportsLine's A-grade picks and Action PRO's edge charts: one letter a
// member can scan, derived from numbers the model already computed — never
// free-form, never contradicting the record.
//
// Bands align with engine/model.py's tiers:
//   PREMIUM (prob >= 0.78) -> A, HIGH (>= floor, default 0.70) -> B,
//   STANDARD -> C. Model-priced picks (tennis/esports) carry a bigger
//   modelProb by construction, so the same bands hold.
export function pickGrade(p) {
  const prob = Number(p.modelProb) || Number(p.edgePct) || 0;
  if (p.tier === "PREMIUM" || prob >= 0.78) return "A";
  if (p.tier === "HIGH" || prob >= 0.70) return "B";
  return "C";
}
