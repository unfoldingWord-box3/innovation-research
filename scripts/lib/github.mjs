// Read-only GitHub access for build.mjs. Three sources share one interface:
// - liveSource: the REST API with a token (the GitHub Action uses this);
// - ghSource: the REST API through the `gh api` command, for Claude routines,
//   where GitHub access goes through a proxy and there is no usable token;
// - fixtureSource: a fixtures file, for tests and local previews.

import { execFile } from 'node:child_process';

const API = 'https://api.github.com';

// The endpoints build.mjs reads, given a function that returns every item of a paged path.
function endpoints(repo, pages) {
  return {
    // Issues only: the issues endpoint also returns pull requests, which carry a pull_request key.
    issues: async () => (await pages(`/repos/${repo}/issues?state=all`)).filter((i) => !i.pull_request),
    collaborators: async () => (await pages(`/repos/${repo}/collaborators?affiliation=all`)).map((u) => u.login),
    thumbsUp: async (number) =>
      (await pages(`/repos/${repo}/issues/${number}/reactions?content=%2B1`)).map((r) => r.user?.login).filter(Boolean),
    comments: async (number) => pages(`/repos/${repo}/issues/${number}/comments`),
    commentThumbsUp: async (commentId) =>
      (await pages(`/repos/${repo}/issues/comments/${commentId}/reactions?content=%2B1`)).map((r) => r.user?.login).filter(Boolean),
  };
}

export function liveSource({ repo, token, fetchImpl = fetch }) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'innovation-research-build',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  async function pages(path) {
    const out = [];
    let url = `${API}${path}${path.includes('?') ? '&' : '?'}per_page=100`;
    while (url) {
      const res = await fetchImpl(url, { headers });
      if (!res.ok) {
        const err = new Error(`GitHub ${res.status} for ${path}`);
        err.status = res.status;
        throw err;
      }
      out.push(...(await res.json()));
      const next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') ?? '');
      url = next ? next[1] : null;
    }
    return out;
  }

  return endpoints(repo, pages);
}

// Runs `gh api <path>` and returns the parsed JSON. A failed call throws an
// error whose status is the HTTP status gh reports, so callers can tell 403 from 404.
export function runGh(path) {
  return new Promise((resolvePromise, reject) => {
    execFile('gh', ['api', path.replace(/^\//, '')], { maxBuffer: 256 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const status = Number((/HTTP (\d{3})/.exec(`${stderr}${stdout}`) ?? [])[1]) || undefined;
        const detail = String(stderr).trim() || error.message;
        const err = new Error(`gh api ${status ?? 'failed'} for ${path}: ${detail}`);
        err.status = status;
        reject(err);
        return;
      }
      try {
        resolvePromise(JSON.parse(stdout));
      } catch {
        reject(new Error(`gh api returned something other than JSON for ${path}`));
      }
    });
  });
}

// Pages with ?page=N until a page comes back short, so it needs no response headers.
export function ghSource({ repo, run = runGh }) {
  async function pages(path) {
    const out = [];
    for (let page = 1; ; page += 1) {
      const items = await run(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      if (!Array.isArray(items)) throw new Error(`gh api did not return a list for ${path}`);
      out.push(...items);
      if (items.length < 100) return out;
    }
  }
  return endpoints(repo, pages);
}

// fixtures: { issues: [...], collaborators: [...] | null, reactions: { "<number>": ["login", ...] },
//             comments: { "<number>": [comment, ...] }, commentReactions: { "<comment id>": ["login", ...] } }
export function fixtureSource(fixtures) {
  return {
    issues: async () => fixtures.issues.filter((i) => !i.pull_request),
    collaborators: async () => {
      if (!Array.isArray(fixtures.collaborators)) {
        const err = new Error('collaborators unavailable in fixtures');
        err.status = 403;
        throw err;
      }
      return fixtures.collaborators;
    },
    thumbsUp: async (number) => fixtures.reactions?.[String(number)] ?? [],
    comments: async (number) => fixtures.comments?.[String(number)] ?? [],
    commentThumbsUp: async (commentId) => fixtures.commentReactions?.[String(commentId)] ?? [],
  };
}
