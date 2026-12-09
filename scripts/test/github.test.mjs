import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ghSource } from '../lib/github.mjs';
import { collect } from '../build.mjs';

// A fake `gh api` runner: serves `total` items per list path, 100 per page, and records each call.
function fakeRunner({ total = 0, fail = {} } = {}) {
  const calls = [];
  const run = async (path) => {
    calls.push(path);
    for (const [fragment, status] of Object.entries(fail)) {
      if (path.includes(fragment)) {
        const err = new Error(`gh api ${status}`);
        err.status = status;
        throw err;
      }
    }
    const page = Number(/[?&]page=(\d+)/.exec(path)[1]);
    const start = (page - 1) * 100;
    const count = Math.max(0, Math.min(100, total - start));
    return Array.from({ length: count }, (_, i) => ({ number: start + i + 1, login: `user${start + i + 1}`, user: { login: `user${start + i + 1}` } }));
  };
  return { run, calls };
}

test('ghSource reads every page and stops at the first short page', async () => {
  const { run, calls } = fakeRunner({ total: 250 });
  const issues = await ghSource({ repo: 'o/r', run }).issues();
  assert.equal(issues.length, 250);
  assert.deepEqual(calls, [
    '/repos/o/r/issues?state=all&per_page=100&page=1',
    '/repos/o/r/issues?state=all&per_page=100&page=2',
    '/repos/o/r/issues?state=all&per_page=100&page=3',
  ]);
});

test('ghSource asks for one more page when a page is exactly full', async () => {
  const { run, calls } = fakeRunner({ total: 200 });
  assert.equal((await ghSource({ repo: 'o/r', run }).collaborators()).length, 200);
  assert.equal(calls.length, 3);
});

test('ghSource keeps the HTTP status of a failed call, and a failed collaborators call makes the vote filter unavailable', async () => {
  const { run } = fakeRunner({ total: 0, fail: { '/collaborators': 403 } });
  await assert.rejects(ghSource({ repo: 'o/r', run }).collaborators(), (err) => err.status === 403);
  const { voteFilter } = await collect(ghSource({ repo: 'o/r', run }));
  assert.equal(voteFilter, 'unavailable');
});
