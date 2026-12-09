import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sections, normalize, currentThinking } from '../lib/parse.mjs';

const fixtures = JSON.parse(await readFile(new URL('./fixtures/sample.json', import.meta.url), 'utf8'));
const issue = (n) => fixtures.issues.find((i) => i.number === n);

test('sections splits headings and maps _No response_ to null', () => {
  const s = sections('### A\n\none\n\n### B\n\n_No response_\n\n### C\n\nline 1\nline 2', ['A', 'B', 'C']);
  assert.deepEqual(s, { A: 'one', B: null, C: 'line 1\nline 2' });
});

test('sections tolerates a missing body', () => {
  assert.deepEqual(sections(null, ['A']), {});
});

test('a heading written inside an answer stays part of that answer', () => {
  const body = '### How did you test it?\n\n### Step 1\nDraft.\n### Step 2\nScore.\n\n### Results\n\nBetter.';
  const s = sections(body, ['How did you test it?', 'Results']);
  assert.equal(s['How did you test it?'], '### Step 1\nDraft.\n### Step 2\nScore.');
  assert.equal(s.Results, 'Better.');
});

test('a complete entry normalizes every field', () => {
  const r = normalize(issue(1));
  assert.equal(r.kind, 'entry');
  assert.equal(r.title, 'Sample: questions first beat key terms first');
  assert.equal(r.area, 'ai-translation');
  assert.equal(r.stage, 'needs-research');
  assert.equal(r.evidence, 'observed');
  assert.equal(r.confidence, 'low');
  assert.equal(r.date_run, '2026-11-22');
  assert.equal(r.related, null);
  assert.match(r.claim, /comprehension questions/);
});

test('invalid evidence and dates become null rather than guesses', () => {
  const r = normalize(issue(7));
  assert.equal(r.evidence, null);
  assert.equal(r.date_run, null);
  assert.equal(r.confidence, 'high');
});

test('an idea keeps its current thinking out of the form fields', () => {
  const r = normalize(issue(2));
  assert.equal(r.kind, 'idea');
  assert.equal(r.related, '#1');
  assert.equal(r.current_thinking, 'SAMPLE. Entry #1 supports this; no replication yet.');
  assert.equal(currentThinking('no markers'), null);
});

test('labels set stage, priority and triage flags', () => {
  const r = normalize(issue(5));
  assert.equal(r.stage, 'needs-definition');
  assert.equal(r.priority_now, true);
  assert.equal(normalize(issue(6)).needs_triage, true);
});

test('an issue that is neither entry nor idea has no kind', () => {
  assert.equal(normalize(issue(4)).kind, null);
});

test('two stage labels are ambiguous and give no stage', () => {
  const r = normalize({ number: 9, title: 'x', labels: ['entry', 'stage:idea', 'stage:verified'], body: '' });
  assert.equal(r.stage, null);
});

test('a comment without the inbox marker is not a suggestion', async () => {
  const { parseSuggestion } = await import('../lib/parse.mjs');
  assert.equal(parseSuggestion({ id: 1, body: '**Suggested idea:** Looks like one\n\nBut no marker.' }), null);
  assert.equal(parseSuggestion({ id: 2, body: '<!-- inbox-idea -->\nNo title line.' }), null);
  assert.equal(normalize({ number: 8, title: 'Idea inbox', labels: ['idea-inbox', 'proposed-idea'], body: '' }).kind, 'inbox');
});
