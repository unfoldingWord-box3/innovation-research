#!/usr/bin/env node
// Builds the dashboard site and its data from the repository's issues.
//
//   node scripts/build.mjs --repo unfoldingWord-box3/innovation-research --out _site
//   node scripts/build.mjs --repo unfoldingWord-box3/innovation-research --source gh --out /tmp/ir
//   node scripts/build.mjs --fixtures scripts/test/fixtures/sample.json --out _site
//
// --source token (the default) reads GITHUB_TOKEN from the environment; the GitHub
// Action uses it. --source gh reads through the `gh api` command; Claude routines use
// it, because their GITHUB_TOKEN is a placeholder. Both only read GitHub.

import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize, parseSuggestion } from './lib/parse.mjs';
import { INBOX_DAYS, PROMOTE_AT } from './lib/fields.mjs';
import { computeStats } from './lib/stats.mjs';
import { liveSource, ghSource, fixtureSource } from './lib/github.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--')) throw new Error(`Unexpected argument ${argv[i]}`);
    out[argv[i].slice(2)] = argv[i + 1];
  }
  return out;
}

// Returns { records, voteFilter }. Votes count only collaborators' 👍 when the
// collaborator list can be read; otherwise trusted stays null and voteFilter
// says "unavailable", so nobody mistakes raw counts for filtered ones.
export async function collect(source) {
  const issues = await source.issues();
  const records = issues.map(normalize);

  let trusted = null;
  let voteFilter = 'collaborators';
  try {
    trusted = new Set((await source.collaborators()).map((l) => l.toLowerCase()));
  } catch (err) {
    voteFilter = 'unavailable';
    console.warn(`Vote filter unavailable (${err.message}); ranking ideas by unfiltered 👍.`);
  }

  const countTrusted = (logins) => logins.filter((l) => trusted.has(l.toLowerCase())).length;

  for (const r of records) {
    if (!trusted || r.kind === 'inbox') continue;
    r.votes.trusted = r.votes.total === 0 ? 0 : countTrusted(await source.thumbsUp(r.number));
  }
  return { records, voteFilter, trusted, countTrusted };
}

// Suggestions from inbox issues opened in the last INBOX_DAYS, newest inbox
// first. Votes on each suggestion comment are filtered like issue votes.
export async function collectSuggestions(source, records, { trusted, countTrusted, now }) {
  const cutoff = now.getTime() - INBOX_DAYS * 24 * 60 * 60 * 1000;
  const inboxes = records
    .filter((r) => r.kind === 'inbox' && new Date(r.created_at).getTime() >= cutoff)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const out = [];
  for (const inbox of inboxes) {
    for (const comment of await source.comments(inbox.number)) {
      const s = parseSuggestion(comment);
      if (!s) continue;
      if (trusted) s.votes.trusted = s.votes.total === 0 ? 0 : countTrusted(await source.commentThumbsUp(s.comment_id));
      out.push({ inbox: inbox.number, inbox_state: inbox.state, ...s });
    }
  }
  const key = trusted ? 'trusted' : 'total';
  return out.sort((a, b) =>
    (a.promoted_to !== null) - (b.promoted_to !== null) ||
    (b.votes[key] ?? 0) - (a.votes[key] ?? 0) ||
    (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

export async function build({ source, out, now = new Date() }) {
  const { records, voteFilter, trusted, countTrusted } = await collect(source);
  const suggestions = await collectSuggestions(source, records, { trusted, countTrusted, now });
  const statePath = join(ROOT, 'rollup', 'state.json');
  const state = existsSync(statePath) ? JSON.parse(await readFile(statePath, 'utf8')) : null;
  // Inbox issues are not research: they stay out of entries.jsonl and every count.
  const tracked = records.filter((r) => r.kind === 'entry' || r.kind === 'idea').sort((a, b) => a.number - b.number);
  const stats = computeStats(tracked, { generatedAt: now.toISOString(), voteFilter, state });
  stats.totals.suggestions = suggestions.filter((s) => s.promoted_to === null).length;
  stats.inbox = { days: INBOX_DAYS, promote_at: PROMOTE_AT };

  await mkdir(join(out, 'data'), { recursive: true });
  await cp(join(ROOT, 'site'), out, { recursive: true });
  await cp(join(ROOT, 'rollup', 'ROLLUP.md'), join(out, 'data', 'ROLLUP.md'));
  await writeFile(join(out, 'data', 'entries.jsonl'), tracked.map((r) => JSON.stringify(r)).join('\n') + (tracked.length ? '\n' : ''));
  await writeFile(join(out, 'data', 'stats.json'), JSON.stringify(stats, null, 2) + '\n');
  await writeFile(join(out, 'data', 'suggestions.json'), JSON.stringify(suggestions, null, 2) + '\n');
  return { stats, count: tracked.length, suggestions: suggestions.length };
}

async function main() {
  const a = args(process.argv.slice(2));
  const out = resolve(a.out ?? '_site');
  let source;
  if (a.fixtures) {
    source = fixtureSource(JSON.parse(await readFile(resolve(a.fixtures), 'utf8')));
  } else if (a.repo) {
    const how = a.source ?? 'token';
    if (how === 'gh') source = ghSource({ repo: a.repo });
    else if (how === 'token') source = liveSource({ repo: a.repo, token: process.env.GITHUB_TOKEN });
    else throw new Error(`Unknown --source ${how}: use token or gh`);
  } else {
    throw new Error('Give --repo owner/name or --fixtures file.json');
  }
  const { stats, count, suggestions } = await build({ source, out });
  console.log(`Wrote ${count} records and ${suggestions} inbox suggestions to ${out}/data (vote filter: ${stats.vote_filter}).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
