import { STAGES, EVIDENCE, AREAS } from './fields.mjs';

// Monday of the ISO week containing the timestamp, as YYYY-MM-DD (UTC).
export function weekOf(timestamp) {
  const d = new Date(timestamp);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

function countBy(records, key, keys) {
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  out.unset = 0;
  for (const r of records) {
    const v = r[key];
    if (v && v in out) out[v] += 1;
    else out.unset += 1;
  }
  return out;
}

// Every number the dashboard shows. Counted here, never by a model.
export function computeStats(records, { generatedAt, voteFilter, state }) {
  const tracked = records.filter((r) => r.kind && r.state !== 'deleted');
  const entries = tracked.filter((r) => r.kind === 'entry');
  const ideas = tracked.filter((r) => r.kind === 'idea');
  const openIdeas = ideas.filter((r) => r.state === 'open');

  const weeks = {};
  for (const e of entries) {
    const w = weekOf(e.created_at);
    weeks[w] = (weeks[w] ?? 0) + 1;
  }
  // Every week from the first entry to the last, so quiet weeks show as zero.
  const timeline = [];
  const sorted = Object.keys(weeks).sort();
  if (sorted.length) {
    const end = new Date(`${sorted[sorted.length - 1]}T00:00:00Z`);
    for (let d = new Date(`${sorted[0]}T00:00:00Z`); d <= end; d.setUTCDate(d.getUTCDate() + 7)) {
      const week = d.toISOString().slice(0, 10);
      timeline.push({ week, entries: weeks[week] ?? 0 });
    }
  }

  const voteKey = voteFilter === 'collaborators' ? 'trusted' : 'total';
  const ranked = [...openIdeas]
    .sort((a, b) => (b.votes[voteKey] ?? 0) - (a.votes[voteKey] ?? 0) || a.number - b.number)
    .map((r) => ({ number: r.number, votes: r.votes[voteKey] ?? 0 }));

  return {
    generated_at: generatedAt,
    vote_filter: voteFilter,
    last_rollup: state?.last_run ?? null,
    totals: {
      entries: entries.length,
      ideas: ideas.length,
      open_ideas: openIdeas.length,
      verified: tracked.filter((r) => r.stage === 'verified').length,
      contributors: new Set(entries.map((e) => e.author).filter(Boolean)).size,
      needs_triage: tracked.filter((r) => r.needs_triage).length,
    },
    entries_by_evidence: countBy(entries, 'evidence', EVIDENCE),
    entries_by_area: countBy(entries, 'area', AREAS),
    by_stage: {
      entries: countBy(entries, 'stage', STAGES),
      ideas: countBy(ideas, 'stage', STAGES),
    },
    timeline,
    ideas_ranked: ranked,
  };
}
