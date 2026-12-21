// When TipLab shows a tip. Pure: safe in server and client code.
// Evidence from the public record (Dec 2026):
//   AI 70%+ sure  -> right 73 of 87 (84%)
//   AI 60-70%     -> right 56 of 103 (54%): not good enough to tip
// And when the AI is far from the market, the market has usually known
// something the AI didn't (injuries, line-ups), so those are skipped too.
export const TIP_MIN_AI = 0.7;
export const TIP_MAX_SPLIT = 0.15;

/** Why a side gets no tip, or null when it qualifies. mk = market's chance. */
export function noTipReason(ai, mk) {
  if (ai == null) return "low";
  if (mk == null) return "nomarket";
  if (Math.abs(ai - mk) > TIP_MAX_SPLIT) return "split";
  if (ai < TIP_MIN_AI) return "low";
  return null;
}
