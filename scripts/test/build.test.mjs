import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build.mjs';
import { fixtureSource } from '../lib/github.mjs';
import { weekOf } from '../lib/stats.mjs';

const fixtures = JSON.parse(await readFile(new URL('./fixtures/sample.json', import.meta.url), 'utf8'));

async function run(fx) {
  const out = await mkdtemp(join(tmpdir(), 'ir-build-'));
  try {
    const { stats } = await build({ source: fixtureSource(fx), out, now: new Date('2026-12-09T00:00:00Z') });
    const lines = (await readFile(join(out, 'data', 'entries.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
    const written = JSON.parse(await readFile(join(out, 'data', 'stats.json'), 'utf8'));
    const html = await readFile(join(out, 'index.html'), 'utf8');
    const rollup = await readFile(join(out, 'data', 'ROLLUP.md'), 'utf8');
    return { stats, lines, written, html, rollup };
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}

test('weekOf returns the Monday of the ISO week', () => {
  assert.equal(weekOf('2026-12-09T12:00:00Z'), '2026-12-07');
  assert.equal(weekOf('2026-12-07T00:00:00Z'), '2026-12-07');
  assert.equal(weekOf('2026-12-06T23:59:59Z'), '2026-11-30');
});

test('build writes the site, the data and the rollup', async () => {
  const { lines, written, html, rollup } = await run(fixtures);
  assert.match(html, /<html/);
  assert.match(rollup, /Rollup/);
  assert.deepEqual(lines.map((l) => l.number), [1, 2, 5, 6, 7]);
  assert.equal(written.generated_at, '2026-12-09T00:00:00.000Z');
});

test('pull requests and unlabelled issues are left out', async () => {
  const { lines } = await run(fixtures);
  assert.ok(!lines.some((l) => l.number === 3));
  assert.ok(!lines.some((l) => l.number === 4));
});

test('only collaborators count toward trusted votes', async () => {
  const { lines, stats } = await run(fixtures);
  const votes = Object.fromEntries(lines.map((l) => [l.number, l.votes]));
  assert.deepEqual(votes[2], { total: 5, trusted: 2 });
  assert.deepEqual(votes[5], { total: 1, trusted: 1 });
  assert.deepEqual(votes[6], { total: 2, trusted: 0 });
  assert.equal(stats.vote_filter, 'collaborators');
  assert.deepEqual(stats.ideas_ranked, [
    { number: 2, votes: 2 },
    { number: 5, votes: 1 },
    { number: 6, votes: 0 },
  ]);
});

test('without a collaborator list, votes are marked unfiltered', async () => {
  const { lines, stats } = await run({ ...fixtures, collaborators: null });
  assert.equal(stats.vote_filter, 'unavailable');
  assert.ok(lines.every((l) => l.votes.trusted === null));
  assert.deepEqual(stats.ideas_ranked.map((r) => r.number), [2, 6, 5]);
});

test('counts come from the records', async () => {
  const { stats } = await run(fixtures);
  assert.deepEqual(stats.totals, { entries: 2, ideas: 3, open_ideas: 3, verified: 1, contributors: 2, needs_triage: 1, suggestions: 2 });
  assert.equal(stats.entries_by_evidence.observed, 1);
  assert.equal(stats.entries_by_evidence.unset, 1);
  assert.equal(stats.by_stage.ideas.idea, 2);
  assert.deepEqual(stats.timeline, [
    { week: '2026-11-23', entries: 1 },
    { week: '2026-11-30', entries: 0 },
    { week: '2026-12-07', entries: 1 },
  ]);
});

async function suggestionsOf(fx) {
  const out = await mkdtemp(join(tmpdir(), 'ir-inbox-'));
  try {
    await build({ source: fixtureSource(fx), out, now: new Date('2026-12-09T00:00:00Z') });
    return {
      suggestions: JSON.parse(await readFile(join(out, 'data', 'suggestions.json'), 'utf8')),
      stats: JSON.parse(await readFile(join(out, 'data', 'stats.json'), 'utf8')),
      lines: (await readFile(join(out, 'data', 'entries.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l)),
    };
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}

test('inbox issues stay out of entries and counts', async () => {
  const { lines, stats } = await suggestionsOf(fixtures);
  assert.ok(!lines.some((l) => l.number === 8 || l.number === 9));
  assert.equal(stats.totals.ideas, 3);
  assert.ok(!stats.ideas_ranked.some((r) => r.number === 8));
});

test('only marked suggestion comments from inboxes in the window are read', async () => {
  const { suggestions } = await suggestionsOf(fixtures);
  assert.deepEqual(suggestions.map((s) => s.comment_id), [101, 104, 102]);
  assert.ok(suggestions.every((s) => s.inbox === 8));
});

test('suggestion votes count only collaborators, and promoted ones sort last', async () => {
  const { suggestions, stats } = await suggestionsOf(fixtures);
  const byId = Object.fromEntries(suggestions.map((s) => [s.comment_id, s]));
  assert.deepEqual(byId[101].votes, { total: 3, trusted: 2 });
  assert.equal(byId[101].area, 'checking');
  assert.deepEqual(byId[101].builds_on, [1]);
  assert.equal(byId[101].text, 'SAMPLE. Back-translate each AI draft and compare it with the source to catch meaning shifts.');
  assert.equal(byId[104].area, null);
  assert.deepEqual(byId[104].builds_on, []);
  assert.equal(byId[102].promoted_to, 2);
  assert.equal(stats.totals.suggestions, 2);
  assert.deepEqual(stats.inbox, { days: 28, promote_at: 2 });
});

test('without a collaborator list, suggestion votes are unfiltered', async () => {
  const { suggestions } = await suggestionsOf({ ...fixtures, collaborators: null });
  assert.ok(suggestions.every((s) => s.votes.trusted === null));
  assert.equal(suggestions[0].comment_id, 101);
});
