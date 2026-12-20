// World events: the crowd's price (engine/events.py) joined with TipLab's
// locked AI forecast (engine/forecast.py). Server-only: reads data/ files.
import fs from "node:fs";
import path from "node:path";

const DATA = path.join(process.cwd(), "data");

function read(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8"));
  } catch {
    return fallback;
  }
}

export { CATEGORY_LABEL, CATEGORY_ORDER } from "./labels";

const keyOf = (ev) => (ev.kind === "binary" ? `${ev.id}:${ev.outcomes[0].id}` : ev.id);

// One row per question on the board. `forecast` is the locked AI entry when
// one exists; each outcome carries the crowd price now and, when forecast,
// the AI number and the crowd price at the moment of the lock.
export function getWorld() {
  const ev = read("events.json", { events: [], generatedAt: null });
  const fc = read("forecasts.json", { items: [], generatedAt: null });
  const byKey = new Map((fc.items || []).map((f) => [f.key, f]));
  const rows = (ev.events || []).map((e) => {
    const f = byKey.get(keyOf(e)) || null;
    const locked = new Map((f?.outcomes || []).map((o) => [String(o.id), o]));
    const outcomes = e.outcomes.map((o) => {
      const l = locked.get(String(o.id));
      return { id: String(o.id), label: o.label, crowd: o.crowd, ai: l ? l.ai : null, crowdAtLock: l ? l.crowd : null };
    });
    return {
      id: e.id, title: e.title, category: e.category, kind: e.kind, endsAt: e.endsAt,
      volume24h: e.volume24h, source: e.source, sourceSlug: e.sourceSlug || null, outcomes,
      forecast: f ? { lockTs: f.lockTs, sources: f.sources || [], headlines: f.headlines || 0, model: f.model } : null,
    };
  });
  return { generatedAt: ev.generatedAt, rows, modelRunAt: fc.lastModelRun || null, model: fc.model || null };
}

export function getWorldRecord() {
  const r = read("forecast_record.json", null);
  if (!r) return { graded: 0, open: 0, recent: [], since: null };
  const n = r.graded || 0;
  return {
    since: r.since, graded: n, open: r.open || 0,
    brierAi: n ? r.brierAiSum / n : null,
    brierCrowd: n ? r.brierCrowdSum / n : null,
    aiCloser: r.aiCloser || 0, crowdCloser: r.crowdCloser || 0, level: r.level || 0,
    recent: r.recent || [],
  };
}

// The headline gap of a row: AI minus crowd on the outcome the AI rates highest.
export function leadOutcome(row) {
  const withAi = row.outcomes.filter((o) => o.ai != null);
  const pool = withAi.length ? withAi : row.outcomes;
  if (!pool.length) return null;
  return pool.reduce((a, b) => ((b.ai ?? b.crowd) > (a.ai ?? a.crowd) ? b : a));
}
