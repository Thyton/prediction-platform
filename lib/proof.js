// The proof behind TipLab AI's numbers, from the graded record
// (data/outlook_record.json: every game TipLab AI put a number on, locked
// before kickoff and graded after). Server-only. Every figure here is a count
// from that file: nothing is estimated, nothing is left out of a bucket.
import { getOutlookRecord } from "./data";

const BUCKETS = [
  ["0-50", 0, 0.5, "Under 50%"],
  ["50-60", 0.5, 0.6, "50–60%"],
  ["60-70", 0.6, 0.7, "60–70%"],
  ["70-80", 0.7, 0.8, "70–80%"],
  ["80-100", 0.8, 1.01, "80%+"],
];

// a bucket needs this many graded games before we quote it
export const MIN_SAMPLE = 10;

export function proofStats() {
  const r = getOutlookRecord();
  const rows = BUCKETS.map(([key, lo, hi, label]) => {
    const b = r.buckets?.[key] || {};
    const n = b.n || 0;
    return {
      key, lo, hi, label, n, hits: b.hits || 0,
      said: n ? (b.probSum || 0) / n : null,
      happened: n ? (b.hits || 0) / n : null,
    };
  });
  const sure = rows.filter((b) => b.lo >= 0.7);
  const sureN = sure.reduce((a, b) => a + b.n, 0);
  const sureHits = sure.reduce((a, b) => a + b.hits, 0);
  return {
    since: r.since, graded: r.graded || 0, hits: r.hits || 0, open: r.open || 0,
    hitRate: r.graded ? r.hits / r.graded : null,
    rows,
    confident: { n: sureN, hits: sureHits, rate: sureN ? sureHits / sureN : null },
  };
}

/** How often TipLab AI's number has come true at this level, or null when the sample is thin. */
export function trackFor(p, stats = proofStats()) {
  if (p == null) return null;
  const b = stats.rows.find((x) => p >= x.lo && p < x.hi);
  return b && b.n >= MIN_SAMPLE ? { label: b.label, n: b.n, hits: b.hits, happened: b.happened } : null;
}

/** Low / Medium / High, by TipLab AI's own chance on its call. */
export function confidence(p) {
  if (p == null) return null;
  if (p >= 0.7) return { level: 3, word: "High" };
  if (p >= 0.6) return { level: 2, word: "Medium" };
  return { level: 1, word: "Low" };
}
